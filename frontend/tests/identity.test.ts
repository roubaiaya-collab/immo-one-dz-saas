import assert from "node:assert/strict";
import { test } from "node:test";

import {
  IdentityError,
  accessTokenExpiry,
  fetchAgencyEmployees,
  refreshWithIdentity,
  toSessionUser,
} from "@/lib/auth/identity";

function fakeJwt(exp: number): string {
  const encode = (value: object) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  return `${encode({ alg: "HS256" })}.${encode({ exp })}.signature`;
}

function withFetch(
  t: { after: (fn: () => void) => void },
  handler: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>,
): void {
  const original = globalThis.fetch;
  globalThis.fetch = handler as typeof fetch;
  t.after(() => {
    globalThis.fetch = original;
  });
}

test("refreshWithIdentity renvoie le nouveau jeton d'accès", async (t) => {
  const access = fakeJwt(Math.floor(Date.now() / 1000) + 900);
  withFetch(t, async () =>
    new Response(JSON.stringify({ access }), {
      status: 200,
      headers: { "content-type": "application/json" },
    }),
  );

  assert.deepEqual(await refreshWithIdentity("refresh-ok"), { access });
});

test("refreshWithIdentity traite 401 comme une session invalide", async (t) => {
  withFetch(t, async () =>
    new Response(JSON.stringify({ detail: "Token is invalid or expired" }), {
      status: 401,
      headers: { "content-type": "application/json" },
    }),
  );

  await assert.rejects(
    () => refreshWithIdentity("refresh-invalid"),
    (error: unknown) => {
      assert.ok(error instanceof IdentityError);
      assert.equal(error.status, 401);
      return true;
    },
  );
});

test("refreshWithIdentity traite 500 comme un service indisponible", async (t) => {
  withFetch(t, async () => new Response("{}", { status: 500 }));

  await assert.rejects(
    () => refreshWithIdentity("refresh-500"),
    (error: unknown) => {
      assert.ok(error instanceof IdentityError);
      assert.equal(error.status, 503);
      return true;
    },
  );
});

test("refreshWithIdentity traite une panne réseau comme indisponible", async (t) => {
  withFetch(t, async () => {
    throw new Error("network down");
  });

  await assert.rejects(
    () => refreshWithIdentity("refresh-network"),
    (error: unknown) => {
      assert.ok(error instanceof IdentityError);
      assert.equal(error.status, 503);
      return true;
    },
  );
});

test("fetchAgencyEmployees envoie le Bearer et lit le tableau", async (t) => {
  let capturedInit: RequestInit | undefined;
  let capturedInput: RequestInfo | URL | undefined;

  withFetch(t, async (input, init) => {
    capturedInput = input;
    capturedInit = init;
    return new Response(
      JSON.stringify([
        {
          id: "agent-1",
          username: "agent1",
          email: "agent1@example.com",
          first_name: "Agent",
          last_name: "One",
          role: "agent",
          is_active: true,
        },
      ]),
      { status: 200, headers: { "content-type": "application/json" } },
    );
  });

  const employees = await fetchAgencyEmployees("access-123");
  assert.equal(employees.length, 1);
  assert.equal(employees[0].id, "agent-1");
  assert.match(String(capturedInput), /\/api\/v1\/employees\/$/);
  assert.equal(
    new Headers(capturedInit?.headers).get("Authorization"),
    "Bearer access-123",
  );
});

test("toSessionUser utilise le nom complet et l'agence", () => {
  const user = toSessionUser({
    id: "user-1",
    username: "manager",
    email: "manager@example.com",
    first_name: "Karim",
    last_name: "Sahraoui",
    role: "manager",
    agency: { id: "agency-1", name: "Agence Alger", status: "active" },
  });

  assert.equal(user.displayName, "Karim Sahraoui");
  assert.deepEqual(user.agency, { id: "agency-1", name: "Agence Alger" });
});

test("toSessionUser rejette un rôle inconnu", () => {
  assert.throws(
    () =>
      toSessionUser({
        id: "user-1",
        username: "unknown",
        email: "unknown@example.com",
        first_name: "",
        last_name: "",
        role: "unknown",
        agency: null,
      }),
    (error: unknown) => {
      assert.ok(error instanceof IdentityError);
      assert.equal(error.status, 502);
      return true;
    },
  );
});

test("accessTokenExpiry lit exp sans vérifier la signature", () => {
  const exp = Math.floor(Date.now() / 1000) + 900;
  assert.equal(accessTokenExpiry(fakeJwt(exp)), exp * 1000);
});
