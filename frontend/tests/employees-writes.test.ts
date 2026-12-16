import assert from "node:assert/strict";
import { test } from "node:test";

import {
  IdentityError,
  IdentityValidationError,
  createEmployee,
  setEmployeeActive,
  updateEmployee,
  type IdentityEmployee,
  type IdentityEmployeeCreatePayload,
  type IdentityEmployeeUpdatePayload,
} from "@/lib/auth/identity";
import type { UserRole } from "@/lib/auth/roles";
import {
  buildRefreshedSession,
  type SessionPayload,
} from "@/lib/auth/session";
import {
  handleCreateEmployee,
  handleSetEmployeeActive,
  handleUpdateEmployee,
  sanitizeEmployeeCreate,
  sanitizeEmployeeUpdate,
  type ManagerEmployeesDependencies,
} from "@/lib/server/manager-employees";
import type { RefreshResult } from "@/lib/server/token-refresh";

const USER_ID = "11111111-1111-4111-8111-111111111111";
const AGENCY_ID = "22222222-2222-4222-8222-222222222222";
const PASSWORD = "Str0ng!Passw0rd";

function makeSession(
  role: UserRole = "admin",
  options: { agency?: { id: string; name: string } | null } = {},
): SessionPayload {
  return {
    v: 1,
    user: {
      id: USER_ID,
      username: role,
      email: `${role}@example.com`,
      displayName: `Utilisateur ${role}`,
      role,
      agency:
        options.agency === undefined
          ? { id: AGENCY_ID, name: "Agence Alger" }
          : options.agency,
    },
    accessToken: "access-old",
    refreshToken: "refresh-token",
    accessExpiresAt: Date.now() + 10 * 60 * 1000,
    expiresAt: Date.now() + 24 * 60 * 60 * 1000,
  };
}

function employee(
  overrides: Partial<IdentityEmployee> = {},
): IdentityEmployee {
  return {
    id: "e1",
    username: "agent.one",
    email: "agent.one@example.dz",
    first_name: "Amine",
    last_name: "Belkacem",
    role: "agent",
    is_active: true,
    date_joined: "2025-09-01T10:00:00Z",
    ...overrides,
  };
}

function createBody(
  overrides: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    username: "agent.one",
    email: "agent.one@example.dz",
    first_name: "Amine",
    last_name: "Belkacem",
    role: "agent",
    password: PASSWORD,
    ...overrides,
  };
}

interface Calls {
  created: { token: string; payload: IdentityEmployeeCreatePayload }[];
  updated: {
    token: string;
    id: string;
    payload: IdentityEmployeeUpdatePayload;
  }[];
  active: { token: string; id: string; active: boolean }[];
  saved: SessionPayload[];
  cleared: number;
  refreshed: number;
}

interface Options {
  session?: SessionPayload | null;
  now?: number;
  refresh?: (session: SessionPayload) => Promise<RefreshResult>;
  create?: (
    token: string,
    payload: IdentityEmployeeCreatePayload,
  ) => Promise<IdentityEmployee>;
  update?: (
    token: string,
    id: string,
    payload: IdentityEmployeeUpdatePayload,
  ) => Promise<IdentityEmployee>;
  active?: (
    token: string,
    id: string,
    active: boolean,
  ) => Promise<IdentityEmployee>;
}

function makeDeps(options: Options = {}): {
  deps: ManagerEmployeesDependencies;
  calls: Calls;
} {
  const calls: Calls = {
    created: [],
    updated: [],
    active: [],
    saved: [],
    cleared: 0,
    refreshed: 0,
  };

  const session =
    options.session === undefined ? makeSession() : options.session;

  const deps: ManagerEmployeesDependencies = {
    getSession: async () => session,
    refresh: async (current) => {
      calls.refreshed += 1;
      return options.refresh
        ? options.refresh(current)
        : { kind: "unavailable" };
    },
    saveSession: async (next) => {
      calls.saved.push(next);
    },
    clearSession: async () => {
      calls.cleared += 1;
    },
    listEmployees: async () => [],
    createEmployee: async (token, payload) => {
      calls.created.push({ token, payload });
      return options.create ? options.create(token, payload) : employee();
    },
    updateEmployee: async (token, id, payload) => {
      calls.updated.push({ token, id, payload });
      return options.update ? options.update(token, id, payload) : employee();
    },
    setEmployeeActive: async (token, id, active) => {
      calls.active.push({ token, id, active });
      return options.active
        ? options.active(token, id, active)
        : employee({ is_active: active });
    },
    now: () => options.now ?? Date.now(),
  };

  return { deps, calls };
}

async function readJson(
  response: Response,
): Promise<Record<string, unknown>> {
  return (await response.json()) as Record<string, unknown>;
}

test("un administrateur crée un employé sans jamais renvoyer le mot de passe", async () => {
  const { deps, calls } = makeDeps();

  const response = await handleCreateEmployee(
    deps,
    createBody({
      username: " agent.one ",
      email: " agent.one@example.dz ",
    }),
  );
  const payload = await readJson(response);

  assert.equal(response.status, 201);
  assert.deepEqual(calls.created, [
    {
      token: "access-old",
      payload: {
        username: "agent.one",
        email: "agent.one@example.dz",
        first_name: "Amine",
        last_name: "Belkacem",
        role: "agent",
        password: PASSWORD,
      },
    },
  ]);
  assert.deepEqual(payload, {
    id: "e1",
    username: "agent.one",
    email: "agent.one@example.dz",
    firstName: "Amine",
    lastName: "Belkacem",
    displayName: "Amine Belkacem",
    role: "agent",
    isActive: true,
    dateJoined: "2025-09-01T10:00:00Z",
  });
  assert.equal("password" in payload, false);
  assert.equal("password_hash" in payload, false);
  assert.doesNotMatch(JSON.stringify(payload), /Str0ng/);
});

test("l'agence, l'identifiant, le statut actif et la date ne peuvent pas être injectés", async () => {
  for (const injected of [
    "agency",
    "agency_id",
    "id",
    "is_active",
    "date_joined",
    "is_staff",
  ]) {
    const { deps, calls } = makeDeps();
    const response = await handleCreateEmployee(
      deps,
      createBody({ [injected]: "valeur-pirate" }),
    );
    const payload = await readJson(response);

    assert.equal(response.status, 400, injected);
    assert.ok(
      (payload.fields as Record<string, string[]>)[injected],
      injected,
    );
    assert.equal(calls.created.length, 0, injected);
  }
});

test("l'agence, l'identifiant et is_active sont aussi refusés en modification", async () => {
  for (const injected of ["agency", "agency_id", "id", "is_active"]) {
    const { deps, calls } = makeDeps();
    const response = await handleUpdateEmployee(deps, "e1", {
      first_name: "Amine",
      [injected]: "valeur-pirate",
    });

    assert.equal(response.status, 400, injected);
    assert.equal(calls.updated.length, 0, injected);
  }
});

test("un manager, un agent et un super administrateur ne peuvent pas écrire", async () => {
  for (const role of ["manager", "agent", "super_admin"] as const) {
    const { deps, calls } = makeDeps({ session: makeSession(role) });

    const created = await handleCreateEmployee(deps, createBody());
    const updated = await handleUpdateEmployee(deps, "e1", {
      first_name: "X",
    });
    const activated = await handleSetEmployeeActive(deps, "e1", false);

    assert.equal(created.status, 403, role);
    assert.equal(updated.status, 403, role);
    assert.equal(activated.status, 403, role);
    assert.equal(calls.created.length, 0, role);
    assert.equal(calls.updated.length, 0, role);
    assert.equal(calls.active.length, 0, role);
  }
});

test("sans session, toute écriture est refusée en 401 avant validation", async () => {
  const { deps, calls } = makeDeps({ session: null });
  const response = await handleCreateEmployee(deps, { n_importe: "quoi" });

  assert.equal(response.status, 401);
  assert.equal(calls.created.length, 0);
});

test("le mot de passe initial et un rôle valide sont obligatoires", async () => {
  const { deps, calls } = makeDeps();

  const withoutPassword = await handleCreateEmployee(
    deps,
    createBody({ password: undefined }),
  );
  const wrongRole = await handleCreateEmployee(
    deps,
    createBody({ role: "propriétaire" }),
  );

  assert.equal(withoutPassword.status, 400);
  assert.ok(
    ((await readJson(withoutPassword)).fields as Record<string, string[]>)
      .password,
  );
  assert.equal(wrongRole.status, 400);
  assert.ok(
    ((await readJson(wrongRole)).fields as Record<string, string[]>).role,
  );
  assert.equal(calls.created.length, 0);
});

test("la modification ne transmet que les champs autorisés et l'identifiant du chemin", async () => {
  const { deps, calls } = makeDeps();

  const response = await handleUpdateEmployee(deps, "e-42", {
    first_name: "  Nour ",
    role: "manager",
  });

  assert.equal(response.status, 200);
  assert.deepEqual(calls.updated, [
    {
      token: "access-old",
      id: "e-42",
      payload: { first_name: "Nour", role: "manager" },
    },
  ]);
});

test("le nom d'utilisateur et le mot de passe ne sont pas modifiables", async () => {
  const { deps, calls } = makeDeps();

  for (const field of ["username", "password", "email_verified"]) {
    const response = await handleUpdateEmployee(deps, "e1", {
      [field]: "valeur",
    });
    const payload = await readJson(response);

    assert.equal(response.status, 400, field);
    assert.ok(
      (payload.fields as Record<string, string[]>)[field],
      field,
    );
  }
  assert.equal(calls.updated.length, 0);
});

test("une modification vide est refusée", async () => {
  const { deps, calls } = makeDeps();
  const response = await handleUpdateEmployee(deps, "e1", {});

  assert.equal(response.status, 400);
  assert.equal(calls.updated.length, 0);
});

test("les erreurs de validation d'Identity sont conservées par champ", async () => {
  const { deps } = makeDeps({
    create: async () => {
      throw new IdentityValidationError("Certaines informations sont invalides.", {
        password: ["Ce mot de passe est trop court."],
        username: ["Un utilisateur avec ce nom existe déjà."],
      });
    },
  });

  const response = await handleCreateEmployee(deps, createBody());
  const payload = await readJson(response);

  assert.equal(response.status, 400);
  assert.equal(payload.error, "Certaines informations sont invalides.");
  assert.deepEqual(payload.fields, {
    password: ["Ce mot de passe est trop court."],
    username: ["Un utilisateur avec ce nom existe déjà."],
  });
});

test("la limite de forfait renvoyée par Identity reste un 400 lisible", async () => {
  const { deps } = makeDeps({
    create: async () => {
      throw new IdentityError(
        "Limite d'employés du forfait atteinte. Passez à un forfait supérieur.",
        400,
      );
    },
  });

  const response = await handleCreateEmployee(deps, createBody());

  assert.equal(response.status, 400);
  assert.match(
    String((await readJson(response)).error),
    /Limite d'employés/,
  );
});

test("un employé d'une autre agence reste introuvable en 404 générique", async () => {
  const { deps } = makeDeps({
    update: async () => {
      throw new IdentityError("Employé introuvable dans cette agence.", 404);
    },
  });

  const response = await handleUpdateEmployee(deps, "autre-agence", {
    first_name: "X",
  });
  const payload = await readJson(response);

  assert.equal(response.status, 404);
  assert.doesNotMatch(String(payload.error), /autre agence|introuvable dans/);
});

test("un 401 inattendu déclenche un seul rafraîchissement puis une nouvelle tentative", async () => {
  const now = Date.now();
  let attempts = 0;
  const { deps, calls } = makeDeps({
    now,
    refresh: async (current) => {
      const next = buildRefreshedSession(
        current,
        "access-new",
        now + 10 * 60 * 1000,
      );
      return { kind: "refreshed", session: next, accessToken: "access-new" };
    },
    update: async (token) => {
      attempts += 1;
      if (attempts === 1) throw new IdentityError("Jeton refusé.", 401);
      assert.equal(token, "access-new");
      return employee({ is_active: true });
    },
  });

  const response = await handleUpdateEmployee(deps, "e1", {
    first_name: "Nour",
  });

  assert.equal(response.status, 200);
  assert.equal(attempts, 2);
  assert.equal(calls.refreshed, 1);
  assert.equal(calls.updated.length, 2);
  assert.equal(calls.saved.length, 1);
  assert.equal(calls.saved[0].accessToken, "access-new");
});

test("un 401 persistant vide la session", async () => {
  const now = Date.now();
  const { deps, calls } = makeDeps({
    now,
    refresh: async (current) => {
      const next = buildRefreshedSession(
        current,
        "access-new",
        now + 10 * 60 * 1000,
      );
      return { kind: "refreshed", session: next, accessToken: "access-new" };
    },
    create: async () => {
      throw new IdentityError("Jeton refusé.", 401);
    },
  });

  const response = await handleCreateEmployee(deps, createBody());

  assert.equal(response.status, 401);
  assert.equal(calls.cleared, 1);
  assert.equal(calls.created.length, 2);
});

test("un jeton proche de l'expiration est rafraîchi avant l'écriture", async () => {
  const now = Date.now();
  const { deps, calls } = makeDeps({
    session: {
      ...makeSession("admin"),
      accessExpiresAt: now + 1_000,
    },
    now,
    refresh: async (current) => {
      const next = buildRefreshedSession(
        current,
        "access-new",
        now + 10 * 60 * 1000,
      );
      return { kind: "refreshed", session: next, accessToken: "access-new" };
    },
  });

  const response = await handleCreateEmployee(deps, createBody());

  assert.equal(response.status, 201);
  assert.deepEqual(calls.created, [
    { token: "access-new", payload: sanitizeEmployeeCreate(createBody()) },
  ]);
  assert.equal(calls.refreshed, 1);
  assert.equal(calls.saved.length, 1);
});

test("un rafraîchissement refusé invalide la session avant toute écriture", async () => {
  const now = Date.now();
  const { deps, calls } = makeDeps({
    session: {
      ...makeSession("admin"),
      accessExpiresAt: now + 1_000,
    },
    now,
    refresh: async () => ({ kind: "invalid" }),
  });

  const response = await handleCreateEmployee(deps, createBody());

  assert.equal(response.status, 401);
  assert.equal(calls.cleared, 1);
  assert.equal(calls.created.length, 0);
});

test("Identity indisponible devient un 503", async () => {
  const { deps } = makeDeps({
    create: async () => {
      throw new IdentityError("Injoignable.", 503);
    },
  });

  const response = await handleCreateEmployee(deps, createBody());
  assert.equal(response.status, 503);
});

test("activation et désactivation transmettent l'action et l'identifiant du chemin", async () => {
  const { deps, calls } = makeDeps();

  const deactivated = await handleSetEmployeeActive(deps, "e-7", false);
  const activated = await handleSetEmployeeActive(deps, "e-7", true);

  assert.equal(deactivated.status, 200);
  assert.equal(activated.status, 200);
  assert.deepEqual(calls.active, [
    { token: "access-old", id: "e-7", active: false },
    { token: "access-old", id: "e-7", active: true },
  ]);
  assert.deepEqual(
    sanitizeEmployeeUpdate({ email: "  nouveau@example.dz " }),
    { email: "nouveau@example.dz" },
  );
});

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

function jsonResponse(status: number, data: unknown): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json" },
  });
}

test("createEmployee appelle l'endpoint Identity existant avec le jeton du serveur", async (t) => {
  const seen: { url: string; method: string; headers: Headers; body: unknown }[] =
    [];
  withFetch(t, async (input, init) => {
    seen.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body ? JSON.parse(String(init.body)) : null,
    });
    return jsonResponse(201, employee());
  });

  const payload: IdentityEmployeeCreatePayload = {
    username: "agent.one",
    email: "agent.one@example.dz",
    first_name: "Amine",
    last_name: "Belkacem",
    role: "agent",
    password: PASSWORD,
  };
  const result = await createEmployee("access-token", payload);

  assert.equal(seen.length, 1);
  assert.match(seen[0].url, /\/api\/v1\/employees\/$/);
  assert.equal(seen[0].method, "POST");
  assert.equal(seen[0].headers.get("authorization"), "Bearer access-token");
  assert.deepEqual(seen[0].body, payload);
  assert.equal(result.id, "e1");
});

test("updateEmployee et setEmployeeActive ciblent les actions Identity existantes", async (t) => {
  const seen: { url: string; method: string; body: unknown }[] = [];
  withFetch(t, async (input, init) => {
    seen.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: init?.body ? JSON.parse(String(init.body)) : null,
    });
    return jsonResponse(200, employee({ is_active: false }));
  });

  await updateEmployee("access-token", "e/1", { first_name: "Nour" });
  await setEmployeeActive("access-token", "e/1", true);
  await setEmployeeActive("access-token", "e/1", false);

  assert.match(seen[0].url, /\/api\/v1\/employees\/e%2F1\/$/);
  assert.equal(seen[0].method, "PATCH");
  assert.deepEqual(seen[0].body, { first_name: "Nour" });

  assert.match(seen[1].url, /\/api\/v1\/employees\/e%2F1\/activate\/$/);
  assert.equal(seen[1].method, "POST");
  assert.equal(seen[1].body, null);

  assert.match(seen[2].url, /\/api\/v1\/employees\/e%2F1\/deactivate\/$/);
  assert.equal(seen[2].method, "POST");
  assert.equal(seen[2].body, null);
});

test("les erreurs Identity sont converties sans exposer le corps brut", async (t) => {
  let respond: () => Response = () => jsonResponse(200, {});
  withFetch(t, async () => respond());

  respond = () =>
    jsonResponse(400, {
      password: ["Ce mot de passe est trop commun."],
      detail: "Certaines informations sont invalides.",
    });
  await assert.rejects(
    () =>
      createEmployee("access-token", {
        ...sanitizeEmployeeCreate(createBody()),
      }),
    (error: unknown) => {
      assert.ok(error instanceof IdentityValidationError);
      assert.equal(error.status, 400);
      assert.deepEqual(error.fields, {
        password: ["Ce mot de passe est trop commun."],
      });
      return true;
    },
  );

  respond = () => jsonResponse(400, ["Limite atteinte."]);
  await assert.rejects(
    () => updateEmployee("access-token", "e1", { first_name: "Nour" }),
    (error: unknown) => {
      assert.ok(error instanceof IdentityError);
      assert.equal(error.status, 400);
      assert.equal(error.message, "Limite atteinte.");
      return true;
    },
  );

  respond = () => jsonResponse(404, { detail: "Not found." });
  await assert.rejects(
    () => setEmployeeActive("access-token", "e1", true),
    (error: unknown) => {
      assert.ok(error instanceof IdentityError);
      assert.equal(error.status, 404);
      return true;
    },
  );

  respond = () =>
    jsonResponse(500, { detail: "Trace interne à ne pas relayer." });
  await assert.rejects(
    () => updateEmployee("access-token", "e1", { last_name: "X" }),
    (error: unknown) => {
      assert.ok(error instanceof IdentityError);
      assert.equal(error.status, 503);
      assert.doesNotMatch(error.message, /Trace interne/);
      return true;
    },
  );
});
