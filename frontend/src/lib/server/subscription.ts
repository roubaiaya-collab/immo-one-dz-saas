import {
  IdentityError,
  type IdentityPayment,
  type IdentityPlan,
  type IdentitySubscription,
} from "@/lib/auth/identity";
import type { UserRole } from "@/lib/auth/roles";
import type { SessionPayload } from "@/lib/auth/session";

import {
  FORBIDDEN_MESSAGE,
  INVALID_BODY_MESSAGE,
  INVALID_DATA_MESSAGE,
  NOT_FOUND_MESSAGE,
  SERVICE_UNAVAILABLE_MESSAGE,
  SESSION_EXPIRED_MESSAGE,
  UNAUTHENTICATED_MESSAGE,
  errorResponse,
  jsonResponse,
} from "./bff-errors";
import { shouldRefresh, type RefreshResult } from "./token-refresh";

/**
 * Surface d'abonnement de l'agence. Les rôles reflètent `IsAgencyAdmin`
 * côté Identity : seul l'administrateur d'agence gère le forfait et les
 * paiements. Un super administrateur n'a pas d'agence et n'y accède jamais.
 */
export const SUBSCRIPTION_ROLES: readonly UserRole[] = ["admin"];

export interface SubscriptionPlanDto {
  id: string;
  code: string;
  name: string;
  price: number;
  maxAgents: number;
  maxProperties: number;
}

export interface SubscriptionPaymentDto {
  id: string;
  planCode: string;
  planName: string;
  amount: number;
  status: string;
  provider: string;
  invoiceNumber: string;
  createdAt: string | null;
  paidAt: string | null;
}

export interface SubscriptionSummaryDto {
  subscribed: boolean;
  plan: SubscriptionPlanDto | null;
  startedAt: string | null;
  endsAt: string | null;
  activeAgents: number;
  plans: SubscriptionPlanDto[];
  payments: SubscriptionPaymentDto[];
}

export interface SubscriptionDependencies {
  getSession(): Promise<SessionPayload | null>;
  refresh(session: SessionPayload): Promise<RefreshResult>;
  saveSession(session: SessionPayload): Promise<void>;
  clearSession(): Promise<void>;
  fetchSubscription(accessToken: string): Promise<IdentitySubscription>;
  fetchPlans(accessToken: string): Promise<IdentityPlan[]>;
  fetchPayments(accessToken: string): Promise<IdentityPayment[]>;
  createPayment(accessToken: string, planCode: string): Promise<IdentityPayment>;
  simulatePayment(
    accessToken: string,
    id: string,
    result: "success" | "failure",
  ): Promise<IdentityPayment>;
  now(): number;
}

interface Authorized {
  session: SessionPayload;
  accessToken: string;
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const PLAN_CODE_RE = /^[a-z0-9][a-z0-9_-]{0,29}$/i;

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function money(value: unknown): number {
  const amount = Number(value);
  return Number.isFinite(amount) ? amount : 0;
}

function toPlanDto(raw: IdentityPlan): SubscriptionPlanDto {
  return {
    id: text(raw.id),
    code: text(raw.code),
    name: text(raw.name),
    price: money(raw.price),
    maxAgents: Number(raw.max_agents) || 0,
    maxProperties: Number(raw.max_properties) || 0,
  };
}

function toPaymentDto(raw: IdentityPayment): SubscriptionPaymentDto {
  return {
    id: text(raw.id),
    planCode: text(raw.plan),
    planName: text(raw.plan_name),
    amount: money(raw.amount),
    status: text(raw.status) || "pending",
    provider: text(raw.provider),
    invoiceNumber: text(raw.invoice_number),
    createdAt: text(raw.created_at) || null,
    paidAt: text(raw.paid_at) || null,
  };
}

function toSummaryDto(
  subscription: IdentitySubscription,
  plans: IdentityPlan[],
  payments: IdentityPayment[],
): SubscriptionSummaryDto {
  return {
    subscribed: subscription.subscribed === true,
    plan: subscription.plan ? toPlanDto(subscription.plan) : null,
    startedAt: text(subscription.started_at) || null,
    endsAt: text(subscription.ends_at) || null,
    activeAgents: Number(subscription.active_agents) || 0,
    plans: plans.map(toPlanDto),
    payments: payments.map(toPaymentDto),
  };
}

async function clearSafely(deps: SubscriptionDependencies): Promise<void> {
  try {
    await deps.clearSession();
  } catch {
    // La session reste rejetée par la réponse 401.
  }
}

async function saveSafely(
  deps: SubscriptionDependencies,
  session: SessionPayload,
): Promise<void> {
  try {
    await deps.saveSession(session);
  } catch {
    // Un cookie non réécrit ne doit pas faire échouer la lecture.
  }
}

async function authorize(
  deps: SubscriptionDependencies,
): Promise<{ ok: true; auth: Authorized } | { ok: false; response: Response }> {
  let session: SessionPayload | null;
  try {
    session = await deps.getSession();
  } catch {
    session = null;
  }

  if (!session) {
    return { ok: false, response: errorResponse(401, UNAUTHENTICATED_MESSAGE) };
  }
  if (!session.user.agency) {
    return { ok: false, response: errorResponse(403, FORBIDDEN_MESSAGE) };
  }
  if (!SUBSCRIPTION_ROLES.includes(session.user.role)) {
    return { ok: false, response: errorResponse(403, FORBIDDEN_MESSAGE) };
  }

  const now = deps.now();
  let accessToken = session.accessToken;

  if (shouldRefresh(session.accessExpiresAt, now)) {
    const outcome = await deps.refresh(session);
    if (outcome.kind === "invalid") {
      await clearSafely(deps);
      return {
        ok: false,
        response: errorResponse(401, SESSION_EXPIRED_MESSAGE),
      };
    }
    if (outcome.kind === "refreshed") {
      session = outcome.session;
      accessToken = outcome.accessToken;
      await saveSafely(deps, session);
    } else if (session.accessExpiresAt <= now) {
      return {
        ok: false,
        response: errorResponse(503, SERVICE_UNAVAILABLE_MESSAGE),
      };
    }
  }

  return { ok: true, auth: { session, accessToken } };
}

/**
 * Exécute un appel Identity avec un seul rafraîchissement forcé en cas de
 * 401, puis traduit l'erreur en réponse BFF stable.
 */
async function runIdentity<T>(
  deps: SubscriptionDependencies,
  auth: Authorized,
  call: (accessToken: string) => Promise<T>,
): Promise<{ ok: true; data: T } | { ok: false; response: Response }> {
  let session = auth.session;
  let accessToken = auth.accessToken;
  let forced = false;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      return { ok: true, data: await call(accessToken) };
    } catch (error) {
      if (!(error instanceof IdentityError)) {
        return {
          ok: false,
          response: errorResponse(503, SERVICE_UNAVAILABLE_MESSAGE),
        };
      }

      if (error.status === 401) {
        if (forced) {
          await clearSafely(deps);
          return {
            ok: false,
            response: errorResponse(401, SESSION_EXPIRED_MESSAGE),
          };
        }

        const outcome = await deps.refresh(session);
        if (outcome.kind === "invalid") {
          await clearSafely(deps);
          return {
            ok: false,
            response: errorResponse(401, SESSION_EXPIRED_MESSAGE),
          };
        }
        if (outcome.kind === "unavailable") {
          return {
            ok: false,
            response: errorResponse(503, SERVICE_UNAVAILABLE_MESSAGE),
          };
        }

        session = outcome.session;
        accessToken = outcome.accessToken;
        await saveSafely(deps, session);
        forced = true;
        continue;
      }

      if (error.status === 403) {
        return { ok: false, response: errorResponse(403, FORBIDDEN_MESSAGE) };
      }
      if (error.status === 404) {
        return { ok: false, response: errorResponse(404, NOT_FOUND_MESSAGE) };
      }
      if (error.status === 400) {
        return {
          ok: false,
          response: errorResponse(
            400,
            error.message || INVALID_DATA_MESSAGE,
          ),
        };
      }

      return {
        ok: false,
        response: errorResponse(503, SERVICE_UNAVAILABLE_MESSAGE),
      };
    }
  }

  return {
    ok: false,
    response: errorResponse(503, SERVICE_UNAVAILABLE_MESSAGE),
  };
}

async function readJsonBody(
  request: Request,
): Promise<Record<string, unknown> | null> {
  const contentType = request.headers
    .get("content-type")
    ?.split(";")[0]
    ?.trim()
    .toLowerCase();

  if (contentType !== "application/json") return null;

  try {
    const body = (await request.json()) as unknown;
    if (!body || typeof body !== "object" || Array.isArray(body)) return null;
    return body as Record<string, unknown>;
  } catch {
    return null;
  }
}

/** Abonnement + forfaits + paiements réels de l'agence authentifiée. */
export async function handleSubscriptionOverview(
  deps: SubscriptionDependencies,
): Promise<Response> {
  const auth = await authorize(deps);
  if (!auth.ok) return auth.response;

  const result = await runIdentity(deps, auth.auth, async (accessToken) => {
    const [subscription, plans, payments] = await Promise.all([
      deps.fetchSubscription(accessToken),
      deps.fetchPlans(accessToken),
      deps.fetchPayments(accessToken),
    ]);
    return toSummaryDto(subscription, plans, payments);
  });

  if (!result.ok) return result.response;
  return jsonResponse(result.data);
}

/**
 * Ouvre une tentative de paiement pour un code de forfait. Le BFF ne fixe
 * jamais de montant : Identity le calcule depuis le forfait.
 */
export async function handleSubscriptionPayment(
  deps: SubscriptionDependencies,
  request: Request,
): Promise<Response> {
  const auth = await authorize(deps);
  if (!auth.ok) return auth.response;

  const body = await readJsonBody(request);
  if (!body) return errorResponse(400, INVALID_BODY_MESSAGE);

  const planCode = text(body.plan);
  if (!PLAN_CODE_RE.test(planCode)) {
    return errorResponse(400, INVALID_DATA_MESSAGE);
  }

  const result = await runIdentity(deps, auth.auth, async (accessToken) =>
    toPaymentDto(await deps.createPayment(accessToken, planCode)),
  );

  if (!result.ok) return result.response;
  return jsonResponse(result.data, 201);
}

/**
 * Finalise une tentative avec le fournisseur simulé existant. Aucun débit
 * réel n'a lieu : la réponse est le paiement Identity, pas une activation
 * décidée par le BFF.
 */
export async function handleSubscriptionSimulation(
  deps: SubscriptionDependencies,
  id: string,
  request: Request,
): Promise<Response> {
  const auth = await authorize(deps);
  if (!auth.ok) return auth.response;

  if (!UUID_RE.test(id)) {
    return errorResponse(404, NOT_FOUND_MESSAGE);
  }

  const body = await readJsonBody(request);
  if (!body) return errorResponse(400, INVALID_BODY_MESSAGE);

  const result = body.result;
  if (result !== "success" && result !== "failure") {
    return errorResponse(400, INVALID_DATA_MESSAGE);
  }

  const simulated = await runIdentity(deps, auth.auth, async (accessToken) =>
    toPaymentDto(await deps.simulatePayment(accessToken, id, result)),
  );

  if (!simulated.ok) return simulated.response;
  return jsonResponse(simulated.data);
}
