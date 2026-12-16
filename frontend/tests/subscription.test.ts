import assert from "node:assert/strict";
import { test } from "node:test";

import type {
  IdentityPayment,
  IdentityPlan,
  IdentitySubscription,
} from "@/lib/auth/identity";
import type { UserRole } from "@/lib/auth/roles";
import type { SessionPayload } from "@/lib/auth/session";
import {
  agentUsagePercent,
  formatDate,
  formatPrice,
  type SubscriptionOverview,
} from "@/lib/api/subscription";
import {
  handlePlatformAgencySubscription,
  type PlatformAgencySubscriptionDependencies,
} from "@/lib/server/platform-agencies";
import {
  handleSubscriptionOverview,
  handleSubscriptionPayment,
  handleSubscriptionSimulation,
  type SubscriptionDependencies,
} from "@/lib/server/subscription";

const AGENCY_ID = "22222222-2222-4222-8222-222222222222";
const PAYMENT_ID = "33333333-3333-4333-8333-333333333333";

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

function rawPlan(overrides: Partial<IdentityPlan> = {}): IdentityPlan {
  return {
    id: "44444444-4444-4444-8444-444444444444",
    code: "pro",
    name: "Pro",
    price: "15000.00",
    max_agents: 20,
    max_properties: 5000,
    ...overrides,
  };
}

function rawPayment(overrides: Partial<IdentityPayment> = {}): IdentityPayment {
  return {
    id: PAYMENT_ID,
    plan: "pro",
    plan_name: "Pro",
    amount: "15000.00",
    status: "paid",
    provider: "simulated",
    invoice_number: "FAC-20261216-33333333",
    created_at: "2026-12-16T10:00:00Z",
    paid_at: "2026-12-16T10:00:05Z",
    ...overrides,
  };
}

function rawSubscription(
  overrides: Partial<IdentitySubscription> = {},
): IdentitySubscription {
  return {
    plan: rawPlan(),
    subscribed: true,
    started_at: "2026-12-16T10:00:00Z",
    ends_at: "2027-01-15T10:00:00Z",
    active_agents: 3,
    ...overrides,
  };
}

function subscriptionDeps(options: {
  role?: UserRole | null;
  expiresIn?: number;
  overviewFailure?: Error;
  createFailure?: Error;
  simulateFailure?: Error;
}) {
  const calls = {
    token: [] as string[],
    plans: [] as string[],
    simulations: [] as Array<{ id: string; result: string }>,
    refreshes: 0,
  };

  const deps: SubscriptionDependencies = {
    getSession: async () =>
      options.role === null ? null : makeSession(options.role ?? "admin"),
    refresh: async () => {
      calls.refreshes += 1;
      return {
        kind: "refreshed",
        session: {
          ...makeSession("admin"),
          accessToken: "fresh-token",
        },
        accessToken: "fresh-token",
      };
    },
    saveSession: async () => {},
    clearSession: async () => {},
    fetchSubscription: async (token) => {
      calls.token.push(token);
      if (options.overviewFailure) throw options.overviewFailure;
      return rawSubscription();
    },
    fetchPlans: async () => [rawPlan({ code: "starter", name: "Starter" })],
    fetchPayments: async () => [
      rawPayment({ status: "pending", invoice_number: "", paid_at: null }),
    ],
    createPayment: async (_token, planCode) => {
      calls.plans.push(planCode);
      if (options.createFailure) throw options.createFailure;
      return rawPayment({ status: "pending", invoice_number: "", paid_at: null });
    },
    simulatePayment: async (_token, id, result) => {
      calls.simulations.push({ id, result });
      if (options.simulateFailure) throw options.simulateFailure;
      return rawPayment({ status: result === "success" ? "paid" : "failed" });
    },
    now: () => Date.now(),
  };

  const base = makeSession(options.role ?? "admin");
  const session =
    options.expiresIn !== undefined
      ? { ...base, accessExpiresAt: Date.now() + options.expiresIn }
      : base;

  return {
    deps: {
      ...deps,
      getSession: async () =>
        options.role === null ? null : session,
    },
    calls,
  };
}

function jsonRequest(body: unknown, contentType = "application/json"): Request {
  return new Request("http://localhost/api/subscription", {
    method: "POST",
    headers: { "content-type": contentType },
    body: JSON.stringify(body),
  });
}

test("abonnement : l'administrateur reçoit les données réelles de son agence", async () => {
  const { deps } = subscriptionDeps({});
  const response = await handleSubscriptionOverview(deps);

  assert.equal(response.status, 200);
  const body = (await response.json()) as SubscriptionOverview;

  assert.equal(body.subscribed, true);
  assert.equal(body.plan?.code, "pro");
  assert.equal(body.plan?.price, 15000);
  assert.equal(body.plan?.maxAgents, 20);
  assert.equal(body.endsAt, "2027-01-15T10:00:00Z");
  assert.equal(body.activeAgents, 3);
  assert.equal(body.plans.length, 1);
  assert.equal(body.payments[0].status, "pending");
});

test("abonnement : manager, agent et super administrateur sont refusés", async () => {
  for (const role of ["manager", "agent", "super_admin"] as const) {
    const { deps, calls } = subscriptionDeps({ role });
    const response = await handleSubscriptionOverview(deps);

    assert.equal(response.status, 403);
    assert.equal(calls.token.length, 0);
  }
});

test("abonnement : sans session ou sans agence, aucun accès", async () => {
  const anonymous = subscriptionDeps({ role: null });
  assert.equal((await handleSubscriptionOverview(anonymous.deps)).status, 401);

  const noAgency = subscriptionDeps({ role: "admin" });
  const session = makeSession("admin");
  noAgency.deps.getSession = async () => ({
    ...session,
    user: { ...session.user, agency: null },
  });
  assert.equal((await handleSubscriptionOverview(noAgency.deps)).status, 403);
});

test("abonnement : un jeton proche de l'expiration est rafraîchi", async () => {
  const { deps, calls } = subscriptionDeps({ expiresIn: 5_000 });
  const response = await handleSubscriptionOverview(deps);

  assert.equal(response.status, 200);
  assert.equal(calls.refreshes, 1);
  assert.equal(calls.token.at(-1), "fresh-token");
});

test("abonnement : une erreur Identity devient 503", async () => {
  const { deps } = subscriptionDeps({
    overviewFailure: new Error("panne"),
  });
  assert.equal((await handleSubscriptionOverview(deps)).status, 503);
});

test("paiement : seul le code du forfait est transmis", async () => {
  const { deps, calls } = subscriptionDeps({});

  const response = await handleSubscriptionPayment(
    deps,
    jsonRequest({
      plan: "pro",
      amount: 1,
      status: "paid",
      agency: AGENCY_ID,
      role: "super_admin",
    }),
  );

  assert.equal(response.status, 201);
  assert.deepEqual(calls.plans, ["pro"]);
  const body = (await response.json()) as IdentityPayment;
  assert.equal(body.status, "pending");
});

test("paiement : un code de forfait invalide est refusé avant Identity", async () => {
  const { deps, calls } = subscriptionDeps({});

  for (const plan of ["", "pro/../admin", "x".repeat(40), 42, null]) {
    const response = await handleSubscriptionPayment(
      deps,
      jsonRequest({ plan }),
    );
    assert.equal(response.status, 400);
  }

  assert.deepEqual(calls.plans, []);
});

test("paiement : un corps non JSON est refusé", async () => {
  const { deps } = subscriptionDeps({});
  const response = await handleSubscriptionPayment(
    deps,
    jsonRequest({ plan: "pro" }, "text/plain"),
  );

  assert.equal(response.status, 400);
});

test("simulation : identifiant non UUID → 404 sans appel Identity", async () => {
  const { deps, calls } = subscriptionDeps({});
  const response = await handleSubscriptionSimulation(
    deps,
    "not-a-uuid",
    jsonRequest({ result: "success" }),
  );

  assert.equal(response.status, 404);
  assert.equal(calls.simulations.length, 0);
});

test("simulation : seuls success et failure sont acceptés", async () => {
  const { deps, calls } = subscriptionDeps({});

  for (const result of ["paid", "SUCCESS", "", null, 1]) {
    const response = await handleSubscriptionSimulation(
      deps,
      PAYMENT_ID,
      jsonRequest({ result }),
    );
    assert.equal(response.status, 400);
  }

  assert.equal(calls.simulations.length, 0);

  const paid = await handleSubscriptionSimulation(
    deps,
    PAYMENT_ID,
    jsonRequest({ result: "success" }),
  );
  const body = (await paid.json()) as IdentityPayment;

  assert.equal(paid.status, 200);
  assert.equal(body.status, "paid");
  assert.deepEqual(calls.simulations, [{ id: PAYMENT_ID, result: "success" }]);
});

test("abonnement super admin : lecture réelle et rôle strict", async () => {
  const calls: string[] = [];

  const deps: PlatformAgencySubscriptionDependencies = {
    getSession: async () => makeSession("super_admin"),
    refresh: async () => {
      throw new Error("refresh ne doit pas être appelé");
    },
    saveSession: async () => {},
    clearSession: async () => {},
    getSubscription: async (_token, id) => {
      calls.push(id);
      return rawSubscription();
    },
    now: () => Date.now(),
  };

  const response = await handlePlatformAgencySubscription({
    deps,
    id: AGENCY_ID,
  });
  const body = (await response.json()) as {
    subscription: {
      subscribed: boolean;
      plan: { code: string; maxAgents: number } | null;
    };
  };

  assert.equal(response.status, 200);
  assert.equal(body.subscription.subscribed, true);
  assert.equal(body.subscription.plan?.code, "pro");
  assert.equal(body.subscription.plan?.maxAgents, 20);
  assert.deepEqual(calls, [AGENCY_ID]);

  const forbidden = await handlePlatformAgencySubscription({
    deps: { ...deps, getSession: async () => makeSession("admin") },
    id: AGENCY_ID,
  });
  assert.equal(forbidden.status, 403);

  const anonymous = await handlePlatformAgencySubscription({
    deps: { ...deps, getSession: async () => null },
    id: AGENCY_ID,
  });
  assert.equal(anonymous.status, 401);
});

test("abonnement super admin : UUID invalide et absence d'abonnement", async () => {
  const deps: PlatformAgencySubscriptionDependencies = {
    getSession: async () => makeSession("super_admin"),
    refresh: async () => {
      throw new Error("refresh ne doit pas être appelé");
    },
    saveSession: async () => {},
    clearSession: async () => {},
    getSubscription: async () =>
      rawSubscription({ plan: null, subscribed: false, started_at: null, ends_at: null }),
    now: () => Date.now(),
  };

  assert.equal(
    (
      await handlePlatformAgencySubscription({ deps, id: "not-a-uuid" })
    ).status,
    404,
  );

  const response = await handlePlatformAgencySubscription({
    deps,
    id: AGENCY_ID,
  });
  const body = (await response.json()) as {
    subscription: { subscribed: boolean; plan: null };
  };

  assert.equal(response.status, 200);
  assert.equal(body.subscription.subscribed, false);
  assert.equal(body.subscription.plan, null);
});

test("affichage : prix, dates et pourcentage d'agents", () => {
  assert.match(formatPrice(15000), /15\s?000/);
  assert.equal(formatDate(null), "-");
  assert.equal(formatDate("not-a-date"), "-");
  assert.match(formatDate("2026-12-16T10:00:00Z"), /2026/);
  assert.equal(agentUsagePercent(3, 20), 15);
  assert.equal(agentUsagePercent(30, 20), 100);
  assert.equal(agentUsagePercent(3, 0), 0);
});
