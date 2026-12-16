import assert from "node:assert/strict";
import { test } from "node:test";

import type {
  IdentityAgency,
  IdentityAgencyStatus,
} from "@/lib/auth/identity";
import type { UserRole } from "@/lib/auth/roles";
import type { SessionPayload } from "@/lib/auth/session";
import {
  countAgenciesByStatus,
  filterAgencies,
  filterAgenciesByStatus,
  type Agency,
} from "@/lib/api/platform-agencies";
import {
  handlePlatformAgencies,
  toAgencyDto,
  type PlatformAgenciesDependencies,
} from "@/lib/server/platform-agencies";

const AGENCY_ID = "22222222-2222-4222-8222-222222222222";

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

function rawAgency(
  overrides: Partial<IdentityAgency> = {},
): IdentityAgency {
  return {
    id: AGENCY_ID,
    name: "Agence Alger",
    address: "12 rue Didouche Mourad",
    phone: "0550 00 00 00",
    email: "contact@agence-alger.dz",
    status: "active",
    created_at: "2026-01-12T10:00:00Z",
    ...overrides,
  };
}

function makeDeps(options: {
  role?: UserRole | null;
  agencies?: IdentityAgency[];
  updated?: IdentityAgency;
  failure?: Error;
}) {
  const calls: {
    list: Array<{
      token: string;
      status: IdentityAgencyStatus | undefined;
    }>;
    actions: Array<{ token: string; id: string; action: string }>;
  } = { list: [], actions: [] };

  const deps: PlatformAgenciesDependencies = {
    getSession: async () =>
      options.role === null
        ? null
        : makeSession(options.role ?? "super_admin"),
    refresh: async () => {
      throw new Error("refresh ne doit pas être appelé");
    },
    saveSession: async () => {},
    clearSession: async () => {},
    listAgencies: async (token, status) => {
      calls.list.push({ token, status });
      if (options.failure) throw options.failure;
      return options.agencies ?? [rawAgency()];
    },
    setAgencyStatus: async (token, id, action) => {
      calls.actions.push({ token, id, action });
      if (options.failure) throw options.failure;
      return options.updated ?? rawAgency({ status: "suspended" });
    },
    now: () => Date.now(),
  };

  return { deps, calls };
}

test("plateforme : le super administrateur liste les agences sans agence liée", async () => {
  const { deps, calls } = makeDeps({ role: "super_admin" });

  const response = await handlePlatformAgencies({ deps });
  const body = (await response.json()) as { agencies: Agency[] };

  assert.equal(response.status, 200);
  assert.equal(calls.list.length, 1);
  assert.equal(calls.list[0].status, undefined);
  assert.equal(body.agencies.length, 1);
  assert.equal(body.agencies[0].name, "Agence Alger");
  assert.equal(body.agencies[0].status, "active");
});

test("plateforme : le filtre de statut est transmis au backend", async () => {
  const { deps, calls } = makeDeps({
    agencies: [rawAgency({ status: "pending" })],
  });

  const response = await handlePlatformAgencies({
    deps,
    status: "pending",
  });

  assert.equal(response.status, 200);
  assert.equal(calls.list[0].status, "pending");
});

test("plateforme : les rôles d'agence et les visiteurs sont refusés", async () => {
  for (const role of ["admin", "manager", "agent"] as const) {
    const { deps, calls } = makeDeps({ role });

    const response = await handlePlatformAgencies({ deps });

    assert.equal(response.status, 403);
    assert.equal(calls.list.length, 0);
    assert.equal(calls.actions.length, 0);
  }

  const { deps } = makeDeps({ role: null });
  const response = await handlePlatformAgencies({ deps });
  assert.equal(response.status, 401);
});

test("plateforme : approuver et suspendre passent par les actions Identity", async () => {
  const { deps, calls } = makeDeps({
    updated: rawAgency({ status: "active" }),
  });

  const response = await handlePlatformAgencies({
    deps,
    id: AGENCY_ID,
    action: "approve",
  });
  const body = (await response.json()) as { agency: Agency };

  assert.equal(response.status, 200);
  assert.equal(body.agency.status, "active");
  assert.deepEqual(calls.actions, [
    { token: "access-token", id: AGENCY_ID, action: "approve" },
  ]);
});

test("plateforme : une action inconnue ou un identifiant invalide est rejeté", async () => {
  const { deps, calls } = makeDeps({});

  const invalidAction = await handlePlatformAgencies({
    deps,
    id: AGENCY_ID,
    action: "delete",
  });
  assert.equal(invalidAction.status, 400);

  const invalidId = await handlePlatformAgencies({
    deps,
    id: "not-a-uuid",
    action: "approve",
  });
  assert.equal(invalidId.status, 404);

  assert.equal(calls.actions.length, 0);
});

test("plateforme : le DTO et les filtres restent purement côté client", () => {
  const dto = toAgencyDto(rawAgency());

  assert.deepEqual(dto, {
    id: AGENCY_ID,
    name: "Agence Alger",
    address: "12 rue Didouche Mourad",
    phone: "0550 00 00 00",
    email: "contact@agence-alger.dz",
    status: "active",
    createdAt: "2026-01-12T10:00:00Z",
  });

  const agencies: Agency[] = [
    dto,
    {
      ...dto,
      id: "33333333-3333-4333-8333-333333333333",
      name: "Agence Oran",
      email: "contact@agence-oran.dz",
      status: "pending",
    },
    {
      ...dto,
      id: "44444444-4444-4444-8444-444444444444",
      name: "Agence Constantine",
      email: "contact@agence-constantine.dz",
      status: "suspended",
    },
  ];

  assert.equal(filterAgencies(agencies, "oran").length, 1);
  assert.equal(filterAgencies(agencies, "constantine").length, 1);
  assert.equal(filterAgencies(agencies, "0550").length, 3);
  assert.equal(filterAgencies(agencies, "introuvable").length, 0);
  assert.equal(filterAgenciesByStatus(agencies, "suspended").length, 1);
  assert.equal(filterAgenciesByStatus(agencies, "all").length, 3);

  assert.deepEqual(countAgenciesByStatus(agencies), {
    pending: 1,
    active: 1,
    suspended: 1,
  });
});
