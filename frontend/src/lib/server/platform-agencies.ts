import {
  IdentityError,
  type IdentityAgency,
  type IdentityAgencyStatus,
  type IdentityPlan,
  type IdentitySubscription,
} from "@/lib/auth/identity";
import type { UserRole } from "@/lib/auth/roles";
import type { SessionPayload } from "@/lib/auth/session";

import {
  FORBIDDEN_MESSAGE,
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
 * Cette surface est réservée au super administrateur, comme `IsSuperAdmin`
 * côté Identity. Elle est volontairement séparée de la matrice BFF des
 * ressources d'agence : un super administrateur n'a aucune agence.
 */
export const PLATFORM_AGENCY_ROLES: readonly UserRole[] = ["super_admin"];

export const AGENCY_STATUSES: readonly IdentityAgencyStatus[] = [
  "pending",
  "active",
  "suspended",
];

export const AGENCY_ACTIONS = ["approve", "suspend"] as const;

export type PlatformAgencyAction = (typeof AGENCY_ACTIONS)[number];

export type PlatformAgencyStatus = "pending" | "active" | "suspended";

export interface AgencyDto {
  id: string;
  name: string;
  address: string;
  phone: string;
  email: string;
  status: PlatformAgencyStatus;
  createdAt: string | null;
}

export interface PlatformAgenciesDependencies {
  getSession(): Promise<SessionPayload | null>;
  refresh(session: SessionPayload): Promise<RefreshResult>;
  saveSession(session: SessionPayload): Promise<void>;
  clearSession(): Promise<void>;
  listAgencies(
    accessToken: string,
    status?: IdentityAgencyStatus,
  ): Promise<IdentityAgency[]>;
  setAgencyStatus(
    accessToken: string,
    id: string,
    action: PlatformAgencyAction,
  ): Promise<IdentityAgency>;
  now(): number;
}

export interface PlatformAgenciesInput {
  deps: PlatformAgenciesDependencies;
  status?: string | null;
  id?: string;
  action?: string | null;
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function toAgencyDto(raw: IdentityAgency): AgencyDto {
  const status = text(raw.status);

  return {
    id: text(raw.id),
    name: text(raw.name),
    address: text(raw.address),
    phone: text(raw.phone),
    email: text(raw.email),
    status:
      status === "active" || status === "suspended"
        ? status
        : "pending",
    createdAt: text(raw.created_at) || null,
  };
}

export function isPlatformAgencyAction(
  value: unknown,
): value is PlatformAgencyAction {
  return (
    typeof value === "string" &&
    (AGENCY_ACTIONS as readonly string[]).includes(value)
  );
}

export function isAgencyStatus(
  value: unknown,
): value is IdentityAgencyStatus {
  return (
    typeof value === "string" &&
    (AGENCY_STATUSES as readonly string[]).includes(value)
  );
}

async function clearSafely(
  deps: PlatformAgenciesDependencies,
): Promise<void> {
  try {
    await deps.clearSession();
  } catch {
    // La session est de toute façon rejetée par la réponse 401.
  }
}

async function saveSafely(
  deps: PlatformAgenciesDependencies,
  session: SessionPayload,
): Promise<void> {
  try {
    await deps.saveSession(session);
  } catch {
    // Un cookie non réécrit ne doit pas faire échouer la requête.
  }
}

/**
 * Sert la liste des agences ou applique une action de cycle de vie.
 * L'identité et le rôle viennent uniquement de la session signée.
 */
export async function handlePlatformAgencies({
  deps,
  status,
  id,
  action,
}: PlatformAgenciesInput): Promise<Response> {
  let session: SessionPayload | null;
  try {
    session = await deps.getSession();
  } catch {
    session = null;
  }

  if (!session) {
    return errorResponse(401, UNAUTHENTICATED_MESSAGE);
  }
  if (!PLATFORM_AGENCY_ROLES.includes(session.user.role)) {
    return errorResponse(403, FORBIDDEN_MESSAGE);
  }

  const isAction = typeof id === "string";

  if (isAction) {
    if (!id || !UUID_RE.test(id)) {
      return errorResponse(404, NOT_FOUND_MESSAGE);
    }
    if (!isPlatformAgencyAction(action)) {
      return errorResponse(400, INVALID_DATA_MESSAGE);
    }
  } else if (status != null && status !== "" && !isAgencyStatus(status)) {
    return errorResponse(400, INVALID_DATA_MESSAGE);
  }

  const now = deps.now();
  let accessToken = session.accessToken;
  let refreshed = false;

  if (shouldRefresh(session.accessExpiresAt, now)) {
    const outcome = await deps.refresh(session);
    if (outcome.kind === "invalid") {
      await clearSafely(deps);
      return errorResponse(401, SESSION_EXPIRED_MESSAGE);
    }
    if (outcome.kind === "refreshed") {
      session = outcome.session;
      accessToken = outcome.accessToken;
      await saveSafely(deps, session);
      refreshed = true;
    } else if (session.accessExpiresAt <= now) {
      return errorResponse(503, SERVICE_UNAVAILABLE_MESSAGE);
    }
  }

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      if (isAction) {
        const agency = await deps.setAgencyStatus(
          accessToken,
          id as string,
          action as PlatformAgencyAction,
        );
        return jsonResponse({ agency: toAgencyDto(agency) });
      }

      const agencies = await deps.listAgencies(
        accessToken,
        isAgencyStatus(status) ? status : undefined,
      );
      return jsonResponse({ agencies: agencies.map(toAgencyDto) });
    } catch (error) {
      const unauthorized =
        error instanceof IdentityError && error.status === 401;

      if (!unauthorized || refreshed) {
        if (error instanceof IdentityError && error.status === 401) {
          await clearSafely(deps);
          return errorResponse(401, SESSION_EXPIRED_MESSAGE);
        }
        if (error instanceof IdentityError && error.status === 403) {
          return errorResponse(403, FORBIDDEN_MESSAGE);
        }
        if (error instanceof IdentityError && error.status === 404) {
          return errorResponse(404, NOT_FOUND_MESSAGE);
        }
        return errorResponse(503, SERVICE_UNAVAILABLE_MESSAGE);
      }

      // Le jeton semblait valide mais Identity le refuse : un seul
      // rafraîchissement forcé puis une seule nouvelle tentative.
      const outcome = await deps.refresh(session);
      if (outcome.kind === "invalid") {
        await clearSafely(deps);
        return errorResponse(401, SESSION_EXPIRED_MESSAGE);
      }
      if (outcome.kind === "unavailable") {
        return errorResponse(503, SERVICE_UNAVAILABLE_MESSAGE);
      }

      session = outcome.session;
      accessToken = outcome.accessToken;
      await saveSafely(deps, session);
      refreshed = true;
    }
  }

  return errorResponse(503, SERVICE_UNAVAILABLE_MESSAGE);
}

export interface PlatformAgencySubscriptionDto {
  subscribed: boolean;
  plan: {
    code: string;
    name: string;
    price: number;
    maxAgents: number;
    maxProperties: number;
  } | null;
  startedAt: string | null;
  endsAt: string | null;
  activeAgents: number;
}

export interface PlatformAgencySubscriptionDependencies {
  getSession(): Promise<SessionPayload | null>;
  refresh(session: SessionPayload): Promise<RefreshResult>;
  saveSession(session: SessionPayload): Promise<void>;
  clearSession(): Promise<void>;
  getSubscription(
    accessToken: string,
    id: string,
  ): Promise<IdentitySubscription>;
  now(): number;
}

function toSubscriptionDto(
  raw: IdentitySubscription,
): PlatformAgencySubscriptionDto {
  const plan: IdentityPlan | null = raw.plan ?? null;

  return {
    subscribed: raw.subscribed === true,
    plan: plan
      ? {
          code: text(plan.code),
          name: text(plan.name),
          price: Number(plan.price) || 0,
          maxAgents: Number(plan.max_agents) || 0,
          maxProperties: Number(plan.max_properties) || 0,
        }
      : null,
    startedAt: text(raw.started_at) || null,
    endsAt: text(raw.ends_at) || null,
    activeAgents: Number(raw.active_agents) || 0,
  };
}

/**
 * Abonnement réel d'une agence pour le super administrateur. Les données
 * viennent d'Identity (`IsSuperAdmin`) ; le BFF ne fabrique aucun forfait.
 */
export async function handlePlatformAgencySubscription({
  deps,
  id,
}: {
  deps: PlatformAgencySubscriptionDependencies;
  id: string;
}): Promise<Response> {
  let session: SessionPayload | null;
  try {
    session = await deps.getSession();
  } catch {
    session = null;
  }

  if (!session) {
    return errorResponse(401, UNAUTHENTICATED_MESSAGE);
  }
  if (!PLATFORM_AGENCY_ROLES.includes(session.user.role)) {
    return errorResponse(403, FORBIDDEN_MESSAGE);
  }
  if (!UUID_RE.test(id)) {
    return errorResponse(404, NOT_FOUND_MESSAGE);
  }

  const now = deps.now();
  let accessToken = session.accessToken;
  let refreshed = false;

  if (shouldRefresh(session.accessExpiresAt, now)) {
    const outcome = await deps.refresh(session);
    if (outcome.kind === "invalid") {
      try {
        await deps.clearSession();
      } catch {
        // La réponse 401 suffit.
      }
      return errorResponse(401, SESSION_EXPIRED_MESSAGE);
    }
    if (outcome.kind === "refreshed") {
      session = outcome.session;
      accessToken = outcome.accessToken;
      try {
        await deps.saveSession(session);
      } catch {
        // Le prochain appel rafraîchira de nouveau.
      }
      refreshed = true;
    } else if (session.accessExpiresAt <= now) {
      return errorResponse(503, SERVICE_UNAVAILABLE_MESSAGE);
    }
  }

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const subscription = await deps.getSubscription(accessToken, id);
      return jsonResponse({ subscription: toSubscriptionDto(subscription) });
    } catch (error) {
      const unauthorized =
        error instanceof IdentityError && error.status === 401;

      if (!unauthorized || refreshed) {
        if (unauthorized) {
          try {
            await deps.clearSession();
          } catch {
            // La réponse 401 suffit.
          }
          return errorResponse(401, SESSION_EXPIRED_MESSAGE);
        }
        if (error instanceof IdentityError && error.status === 403) {
          return errorResponse(403, FORBIDDEN_MESSAGE);
        }
        if (error instanceof IdentityError && error.status === 404) {
          return errorResponse(404, NOT_FOUND_MESSAGE);
        }
        return errorResponse(503, SERVICE_UNAVAILABLE_MESSAGE);
      }

      const outcome = await deps.refresh(session);
      if (outcome.kind === "invalid") {
        try {
          await deps.clearSession();
        } catch {
          // La réponse 401 suffit.
        }
        return errorResponse(401, SESSION_EXPIRED_MESSAGE);
      }
      if (outcome.kind === "unavailable") {
        return errorResponse(503, SERVICE_UNAVAILABLE_MESSAGE);
      }

      session = outcome.session;
      accessToken = outcome.accessToken;
      try {
        await deps.saveSession(session);
      } catch {
        // Le prochain appel rafraîchira de nouveau.
      }
      refreshed = true;
    }
  }

  return errorResponse(503, SERVICE_UNAVAILABLE_MESSAGE);
}