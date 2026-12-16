import assert from "node:assert/strict";
import { test } from "node:test";

import type { UserRole } from "@/lib/auth/roles";
import type { SessionPayload } from "@/lib/auth/session";
import {
  handleMatchingCancelExclusion,
  handleMatchingCommercialStatus,
  handleMatchingConvert,
  handleMatchingReject,
  handleMatchingRecommendation,
  handleMatchingRecommendations,
  handleMatchingRejectionReasons,
  type MatchingDependencies,
} from "@/lib/server/matching";
import type {
  MatchingRequest,
  MatchingResponse,
} from "@/lib/server/matching-service";

const AGENCY_ID = "22222222-2222-4222-8222-222222222222";
const RECOMMENDATION_ID = "33333333-3333-4333-8333-333333333333";
const CLIENT_ID = "44444444-4444-4444-8444-444444444444";
const PROPERTY_ID = "55555555-5555-4555-8555-555555555555";
const EXCLUSION_ID = "66666666-6666-4666-8666-666666666666";
const REASON_ID = "77777777-7777-4777-8777-777777777777";

function makeSession(role: UserRole): SessionPayload {
  return {
    v: 1,
    user: {
      id: "11111111-1111-4111-8111-111111111111",
      username: role,
      email: `${role}@example.dz`,
      displayName: role,
      role,
      agency:
        role === "super_admin"
          ? null
          : { id: AGENCY_ID, name: "Agence Alger" },
    },
    accessToken: "access-token",
    refreshToken: "refresh-token",
    accessExpiresAt: Date.now() + 10 * 60 * 1000,
    expiresAt: Date.now() + 24 * 60 * 60 * 1000,
  };
}

function rawRecommendation(
  overrides: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    id: RECOMMENDATION_ID,
    agency_id: AGENCY_ID,
    client_id: CLIENT_ID,
    property_id: PROPERTY_ID,
    score: "82.50",
    compatibility_state: "active",
    inactive_reason: null,
    commercial_status: "new",
    scoring_configuration_id: "88888888-8888-4888-8888-888888888888",
    is_converted: false,
    converted_at: null,
    converted_by_user_id: null,
    last_calculated_at: "2026-12-16T10:00:00Z",
    created_at: "2026-12-16T09:00:00Z",
    updated_at: "2026-12-16T10:00:00Z",
    ...overrides,
  };
}

function rawHistory(
  overrides: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    id: "99999999-9999-4999-8999-999999999999",
    recommendation_id: RECOMMENDATION_ID,
    event_type: "property_rejected",
    previous_compatibility_state: "active",
    new_compatibility_state: "inactive",
    previous_commercial_status: "interested",
    new_commercial_status: "interested",
    actor_type: "user",
    actor_id: "11111111-1111-4111-8111-111111111111",
    reason_code: "property_rejected",
    comment: "Trop cher",
    metadata: {
      exclusion_id: EXCLUSION_ID,
      previous_score: "82.50",
      new_score: "82.50",
    },
    created_at: "2026-12-16T11:00:00Z",
    ...overrides,
  };
}

interface DepsOptions {
  role?: UserRole | null;
  noAgency?: boolean;
  expiresIn?: number;
  responses?: Array<MatchingResponse | Error>;
}

function makeDeps(options: DepsOptions = {}) {
  const calls: MatchingRequest[] = [];
  const cleared: number[] = [];
  const saved: number[] = [];
  const queue = [...(options.responses ?? [])];
  const refreshes: string[] = [];

  const base = makeSession(options.role ?? "agent");
  const session =
    options.expiresIn !== undefined
      ? { ...base, accessExpiresAt: Date.now() + options.expiresIn }
      : base;

  const deps: MatchingDependencies = {
    getSession: async () => {
      if (options.role === null) return null;
      if (options.noAgency) {
        return { ...session, user: { ...session.user, agency: null } };
      }
      return session;
    },
    refresh: async () => {
      refreshes.push("refresh");
      return {
        kind: "refreshed",
        session: { ...session, accessToken: "fresh-token" },
        accessToken: "fresh-token",
      };
    },
    saveSession: async () => {
      saved.push(1);
    },
    clearSession: async () => {
      cleared.push(1);
    },
    callMatching: async (request) => {
      calls.push(request);
      const next = queue.shift();
      if (next === undefined) return { status: 200, data: {} };
      if (next instanceof Error) throw next;
      return next;
    },
    now: () => Date.now(),
  };

  return { deps, calls, cleared, saved, refreshes };
}

function jsonRequest(body: unknown, contentType = "application/json"): Request {
  return new Request("http://localhost/api/matching", {
    method: "POST",
    headers: { "content-type": contentType },
    body: JSON.stringify(body),
  });
}

async function bodyOf(response: Response): Promise<Record<string, unknown>> {
  return (await response.json()) as Record<string, unknown>;
}

// ---------------------------------------------------------------------------
// Liste et autorisation
// ---------------------------------------------------------------------------

test("matching : liste agence mappée sans identifiants internes", async () => {
  const { deps, calls } = makeDeps({
    responses: [
      {
        status: 200,
        data: {
          count: 1,
          next: null,
          previous: null,
          results: [rawRecommendation()],
        },
      },
    ],
  });

  const response = await handleMatchingRecommendations(
    deps,
    new URL(
      "http://localhost/api/matching/recommendations?commercial_status=new&page_size=50",
    ),
  );

  assert.equal(response.status, 200);
  const body = (await response.json()) as {
    count: number;
    results: Array<Record<string, unknown>>;
  };

  assert.equal(body.count, 1);
  assert.equal(body.results[0].score, 82.5);
  assert.equal(body.results[0].clientId, CLIENT_ID);
  assert.equal(body.results[0].commercialStatus, "new");

  for (const hidden of [
    "agency_id",
    "agencyId",
    "scoring_configuration_id",
    "converted_by_user_id",
  ]) {
    assert.equal(hidden in body.results[0], false);
  }

  assert.equal(calls[0].method, "GET");
  assert.equal(
    calls[0].path,
    "/api/v1/recommendations/?commercial_status=new&page_size=50",
  );
  assert.equal(calls[0].accessToken, "access-token");
});

test("matching : agent, manager et admin autorisés ; super admin et anonyme refusés", async () => {
  for (const role of ["agent", "manager", "admin"] as const) {
    const { deps } = makeDeps({ role });
    const response = await handleMatchingRecommendations(
      deps,
      new URL("http://localhost/api/matching/recommendations"),
    );
    assert.equal(response.status, 200, role);
  }

  const superAdmin = makeDeps({ role: "super_admin" });
  assert.equal(
    (
      await handleMatchingRecommendations(
        superAdmin.deps,
        new URL("http://localhost/api/matching/recommendations"),
      )
    ).status,
    403,
  );
  assert.equal(superAdmin.calls.length, 0);

  const anonymous = makeDeps({ role: null });
  assert.equal(
    (
      await handleMatchingRecommendations(
        anonymous.deps,
        new URL("http://localhost/api/matching/recommendations"),
      )
    ).status,
    401,
  );

  const noAgency = makeDeps({ noAgency: true });
  assert.equal(
    (
      await handleMatchingRecommendations(
        noAgency.deps,
        new URL("http://localhost/api/matching/recommendations"),
      )
    ).status,
    403,
  );
});

test("matching : filtres invalides rejetés avant le service", async () => {
  const invalid = [
    "client_id=not-a-uuid",
    "property_id=123",
    "compatibility_state=maybe",
    "commercial_status=converted",
    "is_converted=yes",
    "page=0",
    "page_size=101",
  ];

  for (const query of invalid) {
    const { deps, calls } = makeDeps();
    const response = await handleMatchingRecommendations(
      deps,
      new URL(`http://localhost/api/matching/recommendations?${query}`),
    );
    assert.equal(response.status, 400, query);
    assert.equal(calls.length, 0, query);
  }
});

// ---------------------------------------------------------------------------
// Détail et historique
// ---------------------------------------------------------------------------

test("matching : détail + historique, UUID invalide et autre agence", async () => {
  const { deps, calls } = makeDeps({
    responses: [
      { status: 200, data: rawRecommendation() },
      { status: 200, data: [rawHistory()] },
    ],
  });

  const response = await handleMatchingRecommendation(
    deps,
    RECOMMENDATION_ID,
  );
  assert.equal(response.status, 200);

  const body = (await response.json()) as {
    recommendation: { id: string };
    history: Array<{ exclusionId: string | null; scoreAfter: string | null }>;
  };
  assert.equal(body.recommendation.id, RECOMMENDATION_ID);
  assert.equal(body.history[0].exclusionId, EXCLUSION_ID);
  assert.equal(body.history[0].scoreAfter, "82.50");
  assert.deepEqual(
    calls.map((call) => call.path),
    [
      `/api/v1/recommendations/${RECOMMENDATION_ID}/`,
      `/api/v1/recommendations/${RECOMMENDATION_ID}/history/`,
    ],
  );

  const invalid = makeDeps();
  assert.equal(
    (await handleMatchingRecommendation(invalid.deps, "not-a-uuid")).status,
    404,
  );
  assert.equal(invalid.calls.length, 0);

  const foreign = makeDeps({
    responses: [{ status: 404, data: { detail: "Not found." } }],
  });
  assert.equal(
    (await handleMatchingRecommendation(foreign.deps, RECOMMENDATION_ID))
      .status,
    404,
  );
});

// ---------------------------------------------------------------------------
// Statut commercial, conversion, rejet, exclusion, motifs
// ---------------------------------------------------------------------------

test("matching : statut commercial limité aux cinq statuts approuvés", async () => {
  const { deps, calls } = makeDeps({
    responses: [
      {
        status: 200,
        data: rawRecommendation({ commercial_status: "contacted" }),
      },
    ],
  });

  const ok = await handleMatchingCommercialStatus(
    deps,
    RECOMMENDATION_ID,
    jsonRequest({ commercial_status: "contacted", agency_id: AGENCY_ID }),
  );
  assert.equal(ok.status, 200);
  assert.deepEqual(calls[0].body, { commercial_status: "contacted" });
  assert.equal(
    calls[0].path,
    `/api/v1/recommendations/${RECOMMENDATION_ID}/commercial-status/`,
  );

  for (const status of ["converted", "paid", "", null, 3]) {
    const invalid = makeDeps();
    const response = await handleMatchingCommercialStatus(
      invalid.deps,
      RECOMMENDATION_ID,
      jsonRequest({ commercial_status: status }),
    );
    assert.equal(response.status, 400, String(status));
    assert.equal(invalid.calls.length, 0);
  }

  const notJson = await handleMatchingCommercialStatus(
    deps,
    RECOMMENDATION_ID,
    jsonRequest({ commercial_status: "contacted" }, "text/plain"),
  );
  assert.equal(notJson.status, 400);
});

test("matching : règle de conversion du backend transmise telle quelle", async () => {
  const { deps } = makeDeps({
    responses: [
      {
        status: 400,
        data: { detail: "Cannot update the status of a converted recommendation." },
      },
    ],
  });

  const response = await handleMatchingCommercialStatus(
    deps,
    RECOMMENDATION_ID,
    jsonRequest({ commercial_status: "interested" }),
  );

  assert.equal(response.status, 400);
  const body = await bodyOf(response);
  assert.match(String(body.error), /converted/);
});

test("matching : conversion sans corps et identifiant validé", async () => {
  const { deps, calls } = makeDeps({
    responses: [
      {
        status: 200,
        data: rawRecommendation({
          is_converted: true,
          compatibility_state: "inactive",
          inactive_reason: "converted",
        }),
      },
    ],
  });

  const response = await handleMatchingConvert(deps, RECOMMENDATION_ID);
  assert.equal(response.status, 200);
  const body = (await response.json()) as {
    isConverted: boolean;
    compatibilityState: string;
  };
  assert.equal(body.isConverted, true);
  assert.equal(body.compatibilityState, "inactive");
  assert.equal(calls[0].method, "POST");
  assert.equal(calls[0].body, undefined);

  const invalid = makeDeps();
  assert.equal((await handleMatchingConvert(invalid.deps, "x")).status, 404);
  assert.equal(invalid.calls.length, 0);
});

test("matching : rejet exige un motif UUID et un commentaire borné", async () => {
  const { deps, calls } = makeDeps({
    responses: [
      {
        status: 201,
        data: {
          recommendation: rawRecommendation({
            compatibility_state: "inactive",
            inactive_reason: "property_rejected",
          }),
          exclusion: {
            id: EXCLUSION_ID,
            agency_id: AGENCY_ID,
            client_id: CLIENT_ID,
            property_id: PROPERTY_ID,
            reason_id: REASON_ID,
            reason_label_snapshot: "Budget",
            comment: "Trop cher",
            excluded_by_user_id: "11111111-1111-4111-8111-111111111111",
            excluded_at: "2026-12-16T11:00:00Z",
            status: "active",
            cancelled_by_user_id: null,
            cancelled_at: null,
          },
        },
      },
    ],
  });

  const response = await handleMatchingReject(
    deps,
    RECOMMENDATION_ID,
    jsonRequest({ reason_id: REASON_ID, comment: "Trop cher" }),
  );

  assert.equal(response.status, 201);
  const body = (await response.json()) as {
    exclusion: Record<string, unknown>;
  };
  assert.equal(body.exclusion.id, EXCLUSION_ID);
  assert.equal(body.exclusion.reasonLabel, "Budget");
  assert.equal("agency_id" in body.exclusion, false);
  assert.equal("excluded_by_user_id" in body.exclusion, false);
  assert.deepEqual(calls[0].body, {
    reason_id: REASON_ID,
    comment: "Trop cher",
  });

  for (const payload of [
    {},
    { reason_id: "not-a-uuid" },
    { reason_id: REASON_ID, comment: 5 },
    { reason_id: REASON_ID, comment: "x".repeat(2001) },
  ]) {
    const invalid = makeDeps();
    const result = await handleMatchingReject(
      invalid.deps,
      RECOMMENDATION_ID,
      jsonRequest(payload),
    );
    assert.equal(result.status, 400, JSON.stringify(payload));
    assert.equal(invalid.calls.length, 0);
  }
});

test("matching : annulation d'exclusion et motifs de rejet", async () => {
  const cancel = makeDeps({
    responses: [
      {
        status: 200,
        data: {
          id: EXCLUSION_ID,
          agency_id: AGENCY_ID,
          client_id: CLIENT_ID,
          property_id: PROPERTY_ID,
          reason_id: REASON_ID,
          reason_label_snapshot: "Budget",
          comment: null,
          excluded_by_user_id: "11111111-1111-4111-8111-111111111111",
          excluded_at: "2026-12-16T11:00:00Z",
          status: "cancelled",
          cancelled_by_user_id: "11111111-1111-4111-8111-111111111111",
          cancelled_at: "2026-12-16T12:00:00Z",
        },
      },
    ],
  });

  const response = await handleMatchingCancelExclusion(
    cancel.deps,
    EXCLUSION_ID,
  );
  assert.equal(response.status, 200);
  const body = (await response.json()) as Record<string, unknown>;
  assert.equal(body.status, "cancelled");
  assert.equal("cancelled_by_user_id" in body, false);
  assert.equal(cancel.calls[0].path, `/api/v1/exclusions/${EXCLUSION_ID}/cancel/`);

  const invalid = makeDeps();
  assert.equal(
    (await handleMatchingCancelExclusion(invalid.deps, "nope")).status,
    404,
  );

  const reasons = makeDeps({
    responses: [
      {
        status: 200,
        data: [
          {
            id: REASON_ID,
            agency_id: null,
            label: "Budget",
            reason_type: "system",
            is_active: true,
            is_system: true,
            created_at: "2026-12-16T10:00:00Z",
            updated_at: "2026-12-16T10:00:00Z",
          },
        ],
      },
    ],
  });

  const reasonsResponse = await handleMatchingRejectionReasons(reasons.deps);
  assert.equal(reasonsResponse.status, 200);
  const reasonsBody = (await reasonsResponse.json()) as Array<
    Record<string, unknown>
  >;
  assert.equal(reasonsBody[0].label, "Budget");
  assert.equal(reasonsBody[0].isSystem, true);
  assert.equal("agency_id" in reasonsBody[0], false);
});

// ---------------------------------------------------------------------------
// Session, rafraîchissement et pannes
// ---------------------------------------------------------------------------

test("matching : un 401 déclenche un seul rafraîchissement puis rejoue", async () => {
  const { deps, calls, refreshes, saved } = makeDeps({
    responses: [
      { status: 401, data: { detail: "Expired." } },
      {
        status: 200,
        data: { count: 0, results: [] },
      },
    ],
  });

  const response = await handleMatchingRecommendations(
    deps,
    new URL("http://localhost/api/matching/recommendations"),
  );

  assert.equal(response.status, 200);
  assert.equal(refreshes.length, 1);
  assert.equal(saved.length, 1);
  assert.deepEqual(
    calls.map((call) => call.accessToken),
    ["access-token", "fresh-token"],
  );
});

test("matching : second 401, panne réseau et 5xx mappés", async () => {
  const expired = makeDeps({
    responses: [
      { status: 401, data: {} },
      { status: 401, data: {} },
    ],
  });
  assert.equal(
    (
      await handleMatchingRecommendations(
        expired.deps,
        new URL("http://localhost/api/matching/recommendations"),
      )
    ).status,
    401,
  );
  assert.equal(expired.cleared.length, 1);

  const down = makeDeps({ responses: [new Error("ECONNREFUSED")] });
  assert.equal(
    (
      await handleMatchingRecommendations(
        down.deps,
        new URL("http://localhost/api/matching/recommendations"),
      )
    ).status,
    503,
  );

  const serverError = makeDeps({ responses: [{ status: 500, data: {} }] });
  assert.equal(
    (
      await handleMatchingRecommendations(
        serverError.deps,
        new URL("http://localhost/api/matching/recommendations"),
      )
    ).status,
    503,
  );

  const forbidden = makeDeps({ responses: [{ status: 403, data: {} }] });
  assert.equal(
    (
      await handleMatchingRecommendations(
        forbidden.deps,
        new URL("http://localhost/api/matching/recommendations"),
      )
    ).status,
    403,
  );
});

test("matching : aucun jeton n'apparaît dans les réponses BFF", async () => {
  const { deps } = makeDeps({
    responses: [
      { status: 200, data: { count: 0, results: [] } },
    ],
  });

  const response = await handleMatchingRecommendations(
    deps,
    new URL("http://localhost/api/matching/recommendations"),
  );
  const serialized = JSON.stringify(await response.json());

  assert.equal(serialized.includes("access-token"), false);
  assert.equal(serialized.includes("refresh-token"), false);
});
