import assert from "node:assert/strict";
import { test } from "node:test";

import type { UserRole } from "@/lib/auth/roles";
import {
  buildRefreshedSession,
  type SessionPayload,
} from "@/lib/auth/session";
import {
  handleBffRequest,
  type BffDependencies,
} from "@/lib/server/bff";
import type {
  BffAction,
  BffResource,
} from "@/lib/server/bff-permissions";
import type {
  PropertyRequest,
  PropertyResponse,
} from "@/lib/server/property-service";
import type { RefreshResult } from "@/lib/server/token-refresh";

const USER_ID = "11111111-1111-4111-8111-111111111111";
const AGENCY_ID = "22222222-2222-4222-8222-222222222222";
const CLIENT_ID = "33333333-3333-4333-8333-333333333333";
const PROPERTY_ID = "44444444-4444-4444-8444-444444444444";
const PROFILE_ID = "55555555-5555-4555-8555-555555555555";
const VISIT_ID = "66666666-6666-4666-8666-666666666666";

function makeSession(
  role: UserRole = "manager",
  accessExpiresAt = Date.now() + 10 * 60 * 1000,
): SessionPayload {
  return {
    v: 1,
    user: {
      id: USER_ID,
      username: role,
      email: `${role}@example.com`,
      displayName: `Utilisateur ${role}`,
      role,
      agency: { id: AGENCY_ID, name: "Agence Alger" },
    },
    accessToken: "access-old",
    refreshToken: "refresh-token",
    accessExpiresAt,
    expiresAt: Date.now() + 24 * 60 * 60 * 1000,
  };
}

interface DepsOptions {
  session?: SessionPayload | null;
  now?: number;
  refresh?: (session: SessionPayload) => Promise<RefreshResult>;
  upstream?: (request: PropertyRequest) => Promise<PropertyResponse>;
  resolveNames?: (ids: string[]) => Map<string, string>;
}

interface Calls {
  upstream: PropertyRequest[];
  saved: SessionPayload[];
  cleared: number;
  refreshed: string[];
  resolved: string[][];
}

function makeDeps(options: DepsOptions = {}): {
  deps: BffDependencies;
  calls: Calls;
} {
  const calls: Calls = {
    upstream: [],
    saved: [],
    cleared: 0,
    refreshed: [],
    resolved: [],
  };
  const session =
    options.session === undefined ? makeSession() : options.session;

  const deps: BffDependencies = {
    getSession: async () => session,
    refresh: async (current) => {
      calls.refreshed.push(current.refreshToken);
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
    callProperty: async (request) => {
      calls.upstream.push(request);
      return options.upstream
        ? options.upstream(request)
        : { status: 200, data: [] };
    },
    resolveNames: async (_token, ids) => {
      calls.resolved.push(ids);
      return options.resolveNames
        ? options.resolveNames(ids)
        : new Map<string, string>();
    },
    now: () => options.now ?? Date.now(),
  };

  return { deps, calls };
}

function makeRequest(
  url: string,
  method: string,
  body?: unknown,
): Request {
  const headers: Record<string, string> = {};
  let payload: string | undefined;
  if (body !== undefined) {
    headers["content-type"] = "application/json";
    payload = JSON.stringify(body);
  }
  return new Request(url, { method, headers, body: payload });
}

async function errorBody(response: Response): Promise<{
  error: string;
  fields: Record<string, string[]>;
}> {
  return (await response.json()) as {
    error: string;
    fields: Record<string, string[]>;
  };
}

const RAW = {
  properties: {
    id: PROPERTY_ID,
    reference: "BI-1042",
    property_type: "apartment",
    transaction_type: "sale",
    price: "28500000.00",
    address: "12 rue Didouche",
    city: "Alger",
    zone: "Hydra",
    surface: "95.00",
    rooms: 3,
    bedrooms: 2,
    status: "available",
    agent_id: USER_ID,
    photo_count: 1,
    created_at: "2026-12-01T10:00:00Z",
    updated_at: "2026-12-01T11:00:00Z",
  },
  clients: {
    id: CLIENT_ID,
    name: "Sarah Benali",
    email: "sarah@example.com",
    phone: "0550 12 34 56",
    client_type: "acheteur",
    commercial_status: "En attente",
    follow_up_status: "Nouveau",
    notes: "",
    created_by_id: USER_ID,
    created_at: "2026-12-01T10:00:00Z",
    updated_at: "2026-12-01T11:00:00Z",
  },
  "search-profiles": {
    id: PROFILE_ID,
    client: CLIENT_ID,
    client_name: "Sarah Benali",
    transaction_type: "sale",
    property_type: "apartment",
    city: "Alger",
    budget: "32000000.00",
    surface_min: "80.00",
    rooms_min: 3,
    notes: "",
    created_at: "2026-12-01T10:00:00Z",
    updated_at: "2026-12-01T11:00:00Z",
  },
  visits: {
    id: VISIT_ID,
    client: CLIENT_ID,
    client_name: "Sarah Benali",
    property: PROPERTY_ID,
    property_reference: "BI-1042",
    created_by_id: USER_ID,
    scheduled_date: "2026-12-20",
    scheduled_time: "10:30:00",
    duration_minutes: 60,
    visit_type: "Visite",
    status: "À confirmer",
    notes: "",
    created_at: "2026-12-01T10:00:00Z",
    updated_at: "2026-12-01T11:00:00Z",
  },
} as const;

test("sans session : 401 et aucun appel backend", async () => {
  const { deps, calls } = makeDeps({ session: null });
  const response = await handleBffRequest({
    request: makeRequest("http://localhost/api/clients", "GET"),
    resource: "clients",
    action: "list",
    deps,
  });

  assert.equal(response.status, 401);
  assert.equal(calls.upstream.length, 0);
  assert.equal((await errorBody(response)).error, "Authentification requise.");
});

test("super_admin : 403", async () => {
  const { deps, calls } = makeDeps({ session: makeSession("super_admin") });
  const response = await handleBffRequest({
    request: makeRequest("http://localhost/api/properties", "GET"),
    resource: "properties",
    action: "list",
    deps,
  });

  assert.equal(response.status, 403);
  assert.equal(calls.upstream.length, 0);
});

test("session sans agence : 403", async () => {
  const session = makeSession();
  session.user.agency = null;
  const { deps, calls } = makeDeps({ session });
  const response = await handleBffRequest({
    request: makeRequest("http://localhost/api/clients", "GET"),
    resource: "clients",
    action: "list",
    deps,
  });

  assert.equal(response.status, 403);
  assert.equal(calls.upstream.length, 0);
});

test("agent ne peut pas créer un bien", async () => {
  const { deps, calls } = makeDeps({ session: makeSession("agent") });
  const response = await handleBffRequest({
    request: makeRequest("http://localhost/api/properties", "POST", {
      reference: "BI-1",
    }),
    resource: "properties",
    action: "create",
    deps,
  });

  assert.equal(response.status, 403);
  assert.equal(calls.upstream.length, 0);
});

test("un manager ne peut pas injecter agency_id, created_by_id, agent_id ou owner_id", async () => {
  const { deps, calls } = makeDeps({
    upstream: async (request) => ({
      status: request.method === "POST" ? 201 : 200,
      data: RAW.properties,
    }),
  });

  const response = await handleBffRequest({
    request: makeRequest("http://localhost/api/properties", "POST", {
      reference: "BI-1042",
      property_type: "apartment",
      transaction_type: "sale",
      price: 28500000,
      address: "12 rue Didouche",
      city: "Alger",
      agency_id: "forged-agency",
      created_by_id: "forged-creator",
      agent_id: "forged-agent",
      owner_id: "forged-owner",
    }),
    resource: "properties",
    action: "create",
    deps,
  });

  assert.equal(response.status, 201);
  assert.equal(calls.upstream.length, 1);
  assert.equal(calls.upstream[0].accessToken, "access-old");
  assert.deepEqual(calls.upstream[0].body, {
    reference: "BI-1042",
    property_type: "apartment",
    transaction_type: "sale",
    price: 28500000,
    address: "12 rue Didouche",
    city: "Alger",
  });
  assert.equal(
    Object.prototype.hasOwnProperty.call(
      calls.upstream[0].body,
      "agency_id",
    ),
    false,
  );
});

test("un agent peut modifier follow_up_status et notes", async () => {
  const { deps, calls } = makeDeps({
    session: makeSession("agent"),
    upstream: async () => ({ status: 200, data: RAW.clients }),
  });

  const response = await handleBffRequest({
    request: makeRequest(
      `http://localhost/api/clients/${CLIENT_ID}`,
      "PATCH",
      {
        follow_up_status: "En cours",
        notes: "Rappeler demain",
      },
    ),
    resource: "clients",
    action: "update",
    id: CLIENT_ID,
    deps,
  });

  assert.equal(response.status, 200);
  assert.deepEqual(calls.upstream[0].body, {
    follow_up_status: "En cours",
    notes: "Rappeler demain",
  });
});

test("un agent ne peut pas modifier commercial_status", async () => {
  const { deps, calls } = makeDeps({ session: makeSession("agent") });
  const response = await handleBffRequest({
    request: makeRequest(
      `http://localhost/api/clients/${CLIENT_ID}`,
      "PATCH",
      {
        follow_up_status: "En cours",
        commercial_status: "Satisfait",
      },
    ),
    resource: "clients",
    action: "update",
    id: CLIENT_ID,
    deps,
  });

  assert.equal(response.status, 400);
  assert.equal(calls.upstream.length, 0);
  const body = await errorBody(response);
  assert.deepEqual(Object.keys(body.fields), ["commercial_status"]);
});

test("un seul appel d'annuaire par requête BFF", async () => {
  const { deps, calls } = makeDeps({
    upstream: async () => ({
      status: 200,
      data: [
        RAW.clients,
        { ...RAW.clients, id: "client-2" },
      ],
    }),
    resolveNames: () =>
      new Map([["11111111-1111-4111-8111-111111111111", "Karim S."]]),
  });

  const response = await handleBffRequest({
    request: makeRequest("http://localhost/api/clients", "GET"),
    resource: "clients",
    action: "list",
    deps,
  });

  assert.equal(response.status, 200);
  assert.equal(calls.resolved.length, 1);
  assert.deepEqual(calls.resolved[0], [USER_ID, USER_ID]);

  const body = (await response.json()) as Array<{ createdByName: string }>;
  assert.equal(body[0].createdByName, "Karim S.");
  assert.equal(body[1].createdByName, "Karim S.");
});

test("une erreur de validation backend est conservée", async () => {
  const { deps } = makeDeps({
    upstream: async () => ({
      status: 400,
      data: { price: ["Le prix doit être supérieur à 0."] },
    }),
  });

  const response = await handleBffRequest({
    request: makeRequest("http://localhost/api/properties", "POST", {
      reference: "BI-1",
    }),
    resource: "properties",
    action: "create",
    deps,
  });

  assert.equal(response.status, 400);
  const body = await errorBody(response);
  assert.deepEqual(body.fields, {
    price: ["Le prix doit être supérieur à 0."],
  });
});

test("un 404 backend est transmis", async () => {
  const { deps } = makeDeps({
    upstream: async () => ({ status: 404, data: { detail: "Not found" } }),
  });

  const response = await handleBffRequest({
    request: makeRequest(
      `http://localhost/api/properties/${PROPERTY_ID}`,
      "PATCH",
      { city: "Oran" },
    ),
    resource: "properties",
    action: "update",
    id: PROPERTY_ID,
    deps,
  });

  assert.equal(response.status, 404);
  assert.equal((await errorBody(response)).error, "Ressource introuvable.");
});

test("un backend injoignable renvoie 503", async () => {
  const { deps } = makeDeps({
    upstream: async () => {
      throw new Error("network down");
    },
  });

  const response = await handleBffRequest({
    request: makeRequest("http://localhost/api/clients", "GET"),
    resource: "clients",
    action: "list",
    deps,
  });

  assert.equal(response.status, 503);
});

test("un jeton expiré est rafraîchi avant l'appel backend", async () => {
  const now = Date.now();
  const session = makeSession("manager", now - 1_000);
  const newSession = buildRefreshedSession(
    session,
    "access-new",
    now + 15 * 60 * 1000,
  );
  const { deps, calls } = makeDeps({
    session,
    now,
    refresh: async () => ({
      kind: "refreshed",
      session: newSession,
      accessToken: "access-new",
    }),
    upstream: async () => ({ status: 200, data: [RAW.clients] }),
  });

  const response = await handleBffRequest({
    request: makeRequest("http://localhost/api/clients", "GET"),
    resource: "clients",
    action: "list",
    deps,
  });

  assert.equal(response.status, 200);
  assert.equal(calls.saved.length, 1);
  assert.equal(calls.saved[0].accessToken, "access-new");
  assert.equal(calls.saved[0].refreshToken, session.refreshToken);
  assert.equal(calls.upstream[0].accessToken, "access-new");
});

test("un refresh 401 efface la session et renvoie 401", async () => {
  const now = Date.now();
  const session = makeSession("manager", now - 1_000);
  const { deps, calls } = makeDeps({
    session,
    now,
    refresh: async () => ({ kind: "invalid" }),
  });

  const response = await handleBffRequest({
    request: makeRequest("http://localhost/api/clients", "GET"),
    resource: "clients",
    action: "list",
    deps,
  });

  assert.equal(response.status, 401);
  assert.equal(calls.cleared, 1);
  assert.equal(calls.upstream.length, 0);
});

test("Identity indisponible avec jeton expiré : 503 sans effacer la session", async () => {
  const now = Date.now();
  const session = makeSession("manager", now - 1_000);
  const { deps, calls } = makeDeps({
    session,
    now,
    refresh: async () => ({ kind: "unavailable" }),
  });

  const response = await handleBffRequest({
    request: makeRequest("http://localhost/api/clients", "GET"),
    resource: "clients",
    action: "list",
    deps,
  });

  assert.equal(response.status, 503);
  assert.equal(calls.cleared, 0);
  assert.equal(calls.upstream.length, 0);
});

test("Identity indisponible avec jeton encore valide : l'appel continue", async () => {
  const now = Date.now();
  const session = makeSession("manager", now + 10_000);
  const { deps, calls } = makeDeps({
    session,
    now,
    refresh: async () => ({ kind: "unavailable" }),
    upstream: async () => ({ status: 200, data: [] }),
  });

  const response = await handleBffRequest({
    request: makeRequest("http://localhost/api/clients", "GET"),
    resource: "clients",
    action: "list",
    deps,
  });

  assert.equal(response.status, 200);
  assert.equal(calls.upstream[0].accessToken, "access-old");
});

test("un 401 Property déclenche un refresh puis une seule nouvelle tentative", async () => {
  const session = makeSession();
  const newSession = buildRefreshedSession(
    session,
    "access-new",
    Date.now() + 15 * 60 * 1000,
  );
  let callsCount = 0;
  const { deps, calls } = makeDeps({
    session,
    refresh: async () => ({
      kind: "refreshed",
      session: newSession,
      accessToken: "access-new",
    }),
    upstream: async () => {
      callsCount += 1;
      if (callsCount === 1) return { status: 401, data: {} };
      return { status: 200, data: [] };
    },
  });

  const response = await handleBffRequest({
    request: makeRequest("http://localhost/api/clients", "GET"),
    resource: "clients",
    action: "list",
    deps,
  });

  assert.equal(response.status, 200);
  assert.equal(calls.upstream.length, 2);
  assert.equal(calls.upstream[0].accessToken, "access-old");
  assert.equal(calls.upstream[1].accessToken, "access-new");
  assert.equal(calls.saved.length, 1);
});

test("un 401 Property suivi d'un refresh invalide renvoie 401", async () => {
  const { deps, calls } = makeDeps({
    refresh: async () => ({ kind: "invalid" }),
    upstream: async () => ({ status: 401, data: {} }),
  });

  const response = await handleBffRequest({
    request: makeRequest("http://localhost/api/clients", "GET"),
    resource: "clients",
    action: "list",
    deps,
  });

  assert.equal(response.status, 401);
  assert.equal(calls.cleared, 1);
  assert.equal(calls.upstream.length, 1);
});

test("les réponses BFF n'exposent jamais les jetons", async () => {
  const { deps } = makeDeps({
    upstream: async () => ({ status: 200, data: [RAW.clients] }),
  });

  const response = await handleBffRequest({
    request: makeRequest("http://localhost/api/clients", "GET"),
    resource: "clients",
    action: "list",
    deps,
  });

  const payload = await response.text();
  assert.equal(response.status, 200);
  assert.equal(payload.includes("accessToken"), false);
  assert.equal(payload.includes("refreshToken"), false);
  assert.equal(payload.includes("access-old"), false);
  assert.equal(payload.includes("refresh-token"), false);
});

test("un identifiant non UUID renvoie 404 sans appel backend", async () => {
  const { deps, calls } = makeDeps();
  const response = await handleBffRequest({
    request: makeRequest("http://localhost/api/clients/not-a-uuid", "PATCH", {
      notes: "x",
    }),
    resource: "clients",
    action: "update",
    id: "not-a-uuid",
    deps,
  });

  assert.equal(response.status, 404);
  assert.equal(calls.upstream.length, 0);
});

test("les filtres Property sont limités à la liste approuvée", async () => {
  const { deps, calls } = makeDeps({
    upstream: async () => ({ status: 200, data: [] }),
  });

  await handleBffRequest({
    request: makeRequest(
      "http://localhost/api/properties?status=available&city=Alger&evil=1&transaction_type=sale",
      "GET",
    ),
    resource: "properties",
    action: "list",
    deps,
  });

  assert.equal(
    calls.upstream[0].path,
    "/api/v1/properties/?status=available&city=Alger&transaction_type=sale",
  );
});

const CRUD_RESOURCES: BffResource[] = [
  "properties",
  "clients",
  "search-profiles",
  "visits",
];

const CRUD_BODIES: Record<BffResource, Record<string, unknown>> = {
  properties: { reference: "BI-1042" },
  clients: { name: "Sarah Benali" },
  "search-profiles": { client: CLIENT_ID },
  visits: { client: CLIENT_ID },
};

for (const resource of CRUD_RESOURCES) {
  const actions: BffAction[] = ["list", "create", "update"];
  if (resource !== "properties") actions.push("delete");

  for (const action of actions) {
    test(`${resource} / ${action} : succès`, async () => {
      const { deps, calls } = makeDeps({
        upstream: async (request) => {
          if (request.method === "GET") {
            return { status: 200, data: [RAW[resource]] };
          }
          if (request.method === "DELETE") {
            return { status: 204, data: null };
          }
          return {
            status: request.method === "POST" ? 201 : 200,
            data: RAW[resource],
          };
        },
      });

      const id = String(RAW[resource].id);
      const response = await handleBffRequest({
        request: makeRequest(
          action === "list"
            ? `http://localhost/api/${resource}`
            : action === "create"
              ? `http://localhost/api/${resource}`
              : `http://localhost/api/${resource}/${id}`,
          action === "list"
            ? "GET"
            : action === "create"
              ? "POST"
              : action === "update"
                ? "PATCH"
                : "DELETE",
          action === "create" || action === "update"
            ? CRUD_BODIES[resource]
            : undefined,
        ),
        resource,
        action,
        ...(action === "update" || action === "delete" ? { id } : {}),
        deps,
      });

      if (action === "delete") {
        assert.equal(response.status, 204);
        assert.equal(await response.text(), "");
        assert.equal(calls.upstream[0].method, "DELETE");
        return;
      }

      assert.equal(response.status, action === "create" ? 201 : 200);
      const body = (await response.json()) as
        | { id: string }
        | Array<{ id: string }>;
      if (action === "list") {
        assert.equal(Array.isArray(body), true);
        assert.equal((body as Array<{ id: string }>)[0].id, id);
      } else {
        assert.equal((body as { id: string }).id, id);
      }
    });
  }
}
