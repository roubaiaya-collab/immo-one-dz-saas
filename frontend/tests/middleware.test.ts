import assert from "node:assert/strict";
import { test } from "node:test";

import { NextRequest } from "next/server";

import { middleware } from "@/middleware";
import { homeForRole, type UserRole } from "@/lib/auth/roles";
import {
  SESSION_COOKIE,
  signSession,
  type SessionPayload,
} from "@/lib/auth/session";

const SECRET = "test-session-secret-at-least-32-characters-long";
process.env.SESSION_SECRET = SECRET;

function makeSession(
  role: UserRole,
  overrides: Partial<SessionPayload> = {},
): SessionPayload {
  return {
    v: 1,
    user: {
      id: "11111111-1111-4111-8111-111111111111",
      username: role,
      email: `${role}@example.com`,
      displayName: `Utilisateur ${role}`,
      role,
      agency:
        role === "super_admin"
          ? null
          : {
              id: "22222222-2222-4222-8222-222222222222",
              name: "Agence Alger",
            },
    },
    accessToken: "access-token",
    refreshToken: "refresh-token",
    accessExpiresAt: Date.now() + 10 * 60 * 1000,
    expiresAt: Date.now() + 24 * 60 * 60 * 1000,
    ...overrides,
  };
}

async function call(
  path: string,
  options: { role?: UserRole; token?: string } = {},
) {
  const headers = new Headers();
  if (options.token) {
    headers.set("cookie", `${SESSION_COOKIE}=${options.token}`);
  } else if (options.role) {
    headers.set(
      "cookie",
      `${SESSION_COOKIE}=${await signSession(makeSession(options.role), SECRET)}`,
    );
  }

  const request = new NextRequest(new URL(path, "http://localhost"), {
    headers,
  });
  const response = await middleware(request);

  return {
    status: response.status,
    headers: response.headers,
    location: response.headers.get("location"),
    isNext: response.headers.get("x-middleware-next") === "1",
  };
}

function assertRedirectsTo(location: string | null, expectedPath: string) {
  assert.ok(location, "une redirection est attendue");
  const url = new URL(location);
  assert.equal(url.pathname, expectedPath);
}

// --- Visiteurs non connectés ---------------------------------------------

test("un visiteur non connecté peut ouvrir la page d'accueil", async () => {
  const response = await call("/");
  assert.equal(response.status, 200);
  assert.equal(response.isNext, true);
  assert.equal(response.location, null);
});

test("un visiteur non connecté peut ouvrir la page de connexion", async () => {
  const response = await call("/login");
  assert.equal(response.status, 200);
  assert.equal(response.isNext, true);
  assert.equal(response.location, null);
});

test("un visiteur non connecté peut ouvrir la page d'inscription", async () => {
  const response = await call("/register");
  assert.equal(response.status, 200);
  assert.equal(response.isNext, true);
  assert.equal(response.location, null);
});

test("un utilisateur connecté est redirigé depuis /register", async () => {
  const response = await call("/register", { role: "manager" });
  assert.equal(response.status, 307);
  assertRedirectsTo(response.location, "/manager");
});

for (const path of ["/admin", "/manager", "/agent", "/super-admin"]) {
  test(`un visiteur non connecté est redirigé depuis ${path}`, async () => {
    const response = await call(path);
    assert.equal(response.status, 307);
    assert.equal(response.isNext, false);
    assertRedirectsTo(response.location, "/login");
    assert.equal(new URL(response.location!).searchParams.get("next"), path);
  });
}

test("le chemin privé et sa requête sont conservés dans next", async () => {
  const response = await call("/manager/clients?status=active&page=2");
  assertRedirectsTo(response.location, "/login");
  assert.equal(
    new URL(response.location!).searchParams.get("next"),
    "/manager/clients?status=active&page=2",
  );
});

test("un cookie de session invalide est traité comme non authentifié", async () => {
  const response = await call("/admin", { token: "invalide.signature" });
  assertRedirectsTo(response.location, "/login");
  assert.equal(new URL(response.location!).searchParams.get("next"), "/admin");
});

test("une session expirée est traitée comme non authentifiée", async () => {
  const token = await signSession(
    makeSession("admin", { expiresAt: Date.now() - 1 }),
    SECRET,
  );
  const response = await call("/admin", { token });
  assertRedirectsTo(response.location, "/login");
});

// --- Utilisateurs connectés ----------------------------------------------

for (const role of [
  "super_admin",
  "admin",
  "manager",
  "agent",
] as const) {
  const home = homeForRole(role);

  test(`${role} : la page d'accueil redirige vers son espace`, async () => {
    const response = await call("/", { role });
    assert.equal(response.status, 307);
    assertRedirectsTo(response.location, home);
  });

  test(`${role} : la page de connexion redirige vers son espace`, async () => {
    const response = await call("/login", { role });
    assert.equal(response.status, 307);
    assertRedirectsTo(response.location, home);
  });
}

const accessMatrix: Array<{
  role: UserRole;
  allowed: string[];
  denied: string[];
}> = [
  {
    role: "super_admin",
    allowed: ["/super-admin", "/super-admin/agencies"],
    denied: ["/admin", "/admin/employees", "/manager", "/agent"],
  },
  {
    role: "admin",
    allowed: ["/admin", "/admin/employees", "/admin/profile"],
    denied: [
      "/super-admin",
      "/super-admin/agencies",
      "/manager",
      "/manager/visits",
      "/agent",
      "/agent/clients",
    ],
  },
  {
    role: "manager",
    allowed: ["/manager", "/manager/visits", "/manager/clients"],
    denied: [
      "/super-admin",
      "/super-admin/agencies",
      "/admin",
      "/admin/employees",
      "/agent",
      "/agent/clients",
    ],
  },
  {
    role: "agent",
    allowed: ["/agent", "/agent/clients", "/agent/calendar"],
    denied: [
      "/super-admin",
      "/super-admin/agencies",
      "/admin",
      "/admin/roles",
      "/manager",
      "/manager/visits",
    ],
  },
];

for (const { role, allowed, denied } of accessMatrix) {
  const home = homeForRole(role);

  for (const path of allowed) {
    test(`${role} peut ouvrir ${path}`, async () => {
      const response = await call(path, { role });
      assert.equal(response.status, 200);
      assert.equal(response.isNext, true);
      assert.equal(response.location, null);
    });
  }

  for (const path of denied) {
    test(`${role} ne peut pas ouvrir ${path}`, async () => {
      const response = await call(path, { role });
      assert.equal(response.status, 307);
      assertRedirectsTo(response.location, home);
    });
  }
}
