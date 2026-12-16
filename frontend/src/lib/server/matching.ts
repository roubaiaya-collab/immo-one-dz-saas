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
  mapUpstreamError,
} from "./bff-errors";
import type {
  MatchingRequest,
  MatchingResponse,
} from "./matching-service";
import { shouldRefresh, type RefreshResult } from "./token-refresh";

/**
 * Rôles d'agence autorisés par le Matching Service.
 *
 * Le backend authentifie tout porteur d'un JWT valide et exige simplement un
 * contexte d'agence (`IsAuthenticatedWithRole`, sans `allowed_roles`). Aucune
 * notion d'agent responsable n'existe dans le modèle `Recommendation` : la
 * visibilité est donc strictement celle de l'agence, identique pour agent,
 * manager et administrateur. Le BFF ne restreint pas davantage et ne prétend
 * pas isoler les agents entre eux (voir le rapport Section 6).
 */
export const MATCHING_ROLES: readonly UserRole[] = [
  "admin",
  "manager",
  "agent",
];

export const COMMERCIAL_STATUSES = [
  "new",
  "contacted",
  "interested",
  "visit_scheduled",
  "negotiation",
] as const;

export type CommercialStatus = (typeof COMMERCIAL_STATUSES)[number];

export const MATCHING_FILTERS = [
  "client_id",
  "property_id",
  "compatibility_state",
  "commercial_status",
  "is_converted",
] as const;

const COMPATIBILITY_STATES = ["active", "inactive"] as const;

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const MAX_PAGE_SIZE = 100;
const MAX_COMMENT_LENGTH = 2000;

export interface MatchingDependencies {
  getSession(): Promise<SessionPayload | null>;
  refresh(session: SessionPayload): Promise<RefreshResult>;
  saveSession(session: SessionPayload): Promise<void>;
  clearSession(): Promise<void>;
  callMatching(request: MatchingRequest): Promise<MatchingResponse>;
  now(): number;
}

export interface MatchingRecommendationDto {
  id: string;
  clientId: string;
  propertyId: string;
  score: number | null;
  compatibilityState: string;
  inactiveReason: string | null;
  commercialStatus: string;
  isConverted: boolean;
  convertedAt: string | null;
  lastCalculatedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MatchingHistoryDto {
  id: string;
  eventType: string;
  previousCompatibilityState: string | null;
  newCompatibilityState: string | null;
  previousCommercialStatus: string | null;
  newCommercialStatus: string | null;
  actorType: string;
  reasonCode: string | null;
  comment: string | null;
  scoreBefore: string | null;
  scoreAfter: string | null;
  exclusionId: string | null;
  createdAt: string;
}

export interface MatchingExclusionDto {
  id: string;
  clientId: string;
  propertyId: string;
  reasonId: string;
  reasonLabel: string;
  comment: string | null;
  status: string;
  excludedAt: string | null;
  cancelledAt: string | null;
}

export interface MatchingReasonDto {
  id: string;
  label: string;
  reasonType: string;
  isSystem: boolean;
}

interface Authorized {
  session: SessionPayload;
  accessToken: string;
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function nullableText(value: unknown): string | null {
  const valueText = text(value);
  return valueText || null;
}

function numberOrNull(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function metadataField(
  metadata: unknown,
  key: string,
): string | null {
  const value = record(metadata)[key];
  return nullableText(value);
}

function toRecommendationDto(raw: unknown): MatchingRecommendationDto {
  const data = record(raw);
  return {
    id: text(data.id),
    clientId: text(data.client_id),
    propertyId: text(data.property_id),
    score: numberOrNull(data.score),
    compatibilityState: text(data.compatibility_state),
    inactiveReason: nullableText(data.inactive_reason),
    commercialStatus: text(data.commercial_status) || "new",
    isConverted: data.is_converted === true,
    convertedAt: nullableText(data.converted_at),
    lastCalculatedAt: nullableText(data.last_calculated_at),
    createdAt: text(data.created_at),
    updatedAt: text(data.updated_at),
  };
}

function toHistoryDto(raw: unknown): MatchingHistoryDto {
  const data = record(raw);
  return {
    id: text(data.id),
    eventType: text(data.event_type),
    previousCompatibilityState: nullableText(
      data.previous_compatibility_state,
    ),
    newCompatibilityState: nullableText(data.new_compatibility_state),
    previousCommercialStatus: nullableText(
      data.previous_commercial_status,
    ),
    newCommercialStatus: nullableText(data.new_commercial_status),
    actorType: text(data.actor_type),
    reasonCode: nullableText(data.reason_code),
    comment: nullableText(data.comment),
    scoreBefore: metadataField(data.metadata, "previous_score"),
    scoreAfter: metadataField(data.metadata, "new_score"),
    exclusionId: metadataField(data.metadata, "exclusion_id"),
    createdAt: text(data.created_at),
  };
}

function toExclusionDto(raw: unknown): MatchingExclusionDto {
  const data = record(raw);
  return {
    id: text(data.id),
    clientId: text(data.client_id),
    propertyId: text(data.property_id),
    reasonId: text(data.reason_id),
    reasonLabel: text(data.reason_label_snapshot),
    comment: nullableText(data.comment),
    status: text(data.status),
    excludedAt: nullableText(data.excluded_at),
    cancelledAt: nullableText(data.cancelled_at),
  };
}

function toReasonDto(raw: unknown): MatchingReasonDto {
  const data = record(raw);
  return {
    id: text(data.id),
    label: text(data.label),
    reasonType: text(data.reason_type),
    isSystem: data.is_system === true,
  };
}

async function clearSafely(deps: MatchingDependencies): Promise<void> {
  try {
    await deps.clearSession();
  } catch {
    // La session reste rejetée par la réponse 401.
  }
}

async function saveSafely(
  deps: MatchingDependencies,
  session: SessionPayload,
): Promise<void> {
  try {
    await deps.saveSession(session);
  } catch {
    // Un cookie non réécrit ne doit pas faire échouer la lecture.
  }
}

async function authorize(
  deps: MatchingDependencies,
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
  if (!MATCHING_ROLES.includes(session.user.role)) {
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
 * Exécute un appel Matching avec un seul rafraîchissement forcé en cas de
 * 401, puis traduit la réponse du service en réponse BFF stable.
 */
async function runMatching<T>(
  deps: MatchingDependencies,
  auth: Authorized,
  call: (accessToken: string) => Promise<MatchingResponse>,
  map: (data: unknown) => T,
): Promise<{ ok: true; data: T } | { ok: false; response: Response }> {
  let session = auth.session;
  let accessToken = auth.accessToken;
  let forced = false;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    let upstream: MatchingResponse;
    try {
      upstream = await call(accessToken);
    } catch {
      return {
        ok: false,
        response: errorResponse(503, SERVICE_UNAVAILABLE_MESSAGE),
      };
    }

    if (upstream.status >= 200 && upstream.status < 300) {
      return { ok: true, data: map(upstream.data) };
    }

    if (upstream.status === 401 && !forced) {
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

    if (upstream.status === 401) {
      await clearSafely(deps);
      return {
        ok: false,
        response: errorResponse(401, SESSION_EXPIRED_MESSAGE),
      };
    }

    const mapped = mapUpstreamError(upstream.status, upstream.data);
    return {
      ok: false,
      response: errorResponse(
        mapped.status,
        mapped.body.error,
        mapped.body.fields,
      ),
    };
  }

  return {
    ok: false,
    response: errorResponse(503, SERVICE_UNAVAILABLE_MESSAGE),
  };
}

function upstreamPath(path: string): string {
  return `/api/v1${path}`;
}

function isUuid(value: string): boolean {
  return UUID_RE.test(value);
}

// ---------------------------------------------------------------------------
// Lecture des entrées
// ---------------------------------------------------------------------------

interface ListQuery {
  search: string;
}

/**
 * Construit la query string transmise au Matching Service. Seuls les filtres
 * documentés par l'API sont acceptés ; toute valeur invalide est rejetée
 * avant l'appel. Aucun paramètre d'agence ou d'agent n'est transmis.
 */
function readListQuery(url: URL): ListQuery | { error: Response } {
  const params = new URLSearchParams();

  for (const filter of MATCHING_FILTERS) {
    const value = url.searchParams.get(filter);
    if (value === null || value === "") continue;

    if (filter === "client_id" || filter === "property_id") {
      if (!isUuid(value)) {
        return { error: errorResponse(400, INVALID_DATA_MESSAGE) };
      }
    } else if (filter === "compatibility_state") {
      if (
        !COMPATIBILITY_STATES.includes(
          value as (typeof COMPATIBILITY_STATES)[number],
        )
      ) {
        return { error: errorResponse(400, INVALID_DATA_MESSAGE) };
      }
    } else if (filter === "commercial_status") {
      if (
        !COMMERCIAL_STATUSES.includes(value as CommercialStatus)
      ) {
        return { error: errorResponse(400, INVALID_DATA_MESSAGE) };
      }
    } else if (filter === "is_converted") {
      if (value !== "true" && value !== "false") {
        return { error: errorResponse(400, INVALID_DATA_MESSAGE) };
      }
    }

    params.set(filter, value);
  }

  const page = url.searchParams.get("page");
  if (page !== null && page !== "") {
    const parsed = Number(page);
    if (!Number.isInteger(parsed) || parsed < 1) {
      return { error: errorResponse(400, INVALID_DATA_MESSAGE) };
    }
    params.set("page", String(parsed));
  }

  const pageSize = url.searchParams.get("page_size");
  if (pageSize !== null && pageSize !== "") {
    const parsed = Number(pageSize);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > MAX_PAGE_SIZE) {
      return { error: errorResponse(400, INVALID_DATA_MESSAGE) };
    }
    params.set("page_size", String(parsed));
  }

  const search = params.toString();
  return { search: search ? `?${search}` : "" };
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

// ---------------------------------------------------------------------------
// Handlers
// ---------------------------------------------------------------------------

/** Liste paginée des recommandations de l'agence authentifiée. */
export async function handleMatchingRecommendations(
  deps: MatchingDependencies,
  url: URL,
): Promise<Response> {
  const auth = await authorize(deps);
  if (!auth.ok) return auth.response;

  const query = readListQuery(url);
  if ("error" in query) return query.error;

  const result = await runMatching(
    deps,
    auth.auth,
    (accessToken) =>
      deps.callMatching({
        method: "GET",
        path: upstreamPath(`/recommendations/${query.search}`),
        accessToken,
      }),
    (data) => {
      const payload = record(data);
      const results = Array.isArray(payload.results) ? payload.results : [];
      return {
        count: Number(payload.count) || 0,
        results: results.map(toRecommendationDto),
      };
    },
  );

  if (!result.ok) return result.response;
  return jsonResponse(result.data);
}

/** Détail d'une recommandation et son historique. */
export async function handleMatchingRecommendation(
  deps: MatchingDependencies,
  id: string,
): Promise<Response> {
  const auth = await authorize(deps);
  if (!auth.ok) return auth.response;

  if (!isUuid(id)) {
    return errorResponse(404, NOT_FOUND_MESSAGE);
  }

  const result = await runMatching(
    deps,
    auth.auth,
    async (accessToken) => {
      const detail = await deps.callMatching({
        method: "GET",
        path: upstreamPath(`/recommendations/${id}/`),
        accessToken,
      });
      if (detail.status < 200 || detail.status >= 300) return detail;

      const history = await deps.callMatching({
        method: "GET",
        path: upstreamPath(`/recommendations/${id}/history/`),
        accessToken,
      });
      if (history.status < 200 || history.status >= 300) return history;

      return {
        status: 200,
        data: {
          recommendation: detail.data,
          history: history.data,
        },
      };
    },
    (data) => {
      const payload = record(data);
      const history = Array.isArray(payload.history) ? payload.history : [];
      return {
        recommendation: toRecommendationDto(payload.recommendation),
        history: history.map(toHistoryDto),
      };
    },
  );

  if (!result.ok) return result.response;
  return jsonResponse(result.data);
}

/** Mise à jour du statut commercial d'une recommandation. */
export async function handleMatchingCommercialStatus(
  deps: MatchingDependencies,
  id: string,
  request: Request,
): Promise<Response> {
  const auth = await authorize(deps);
  if (!auth.ok) return auth.response;

  if (!isUuid(id)) {
    return errorResponse(404, NOT_FOUND_MESSAGE);
  }

  const body = await readJsonBody(request);
  if (!body) return errorResponse(400, INVALID_BODY_MESSAGE);

  const commercialStatus = body.commercial_status;
  if (
    typeof commercialStatus !== "string" ||
    !COMMERCIAL_STATUSES.includes(commercialStatus as CommercialStatus)
  ) {
    return errorResponse(400, INVALID_DATA_MESSAGE);
  }

  const result = await runMatching(
    deps,
    auth.auth,
    (accessToken) =>
      deps.callMatching({
        method: "PATCH",
        path: upstreamPath(`/recommendations/${id}/commercial-status/`),
        accessToken,
        body: { commercial_status: commercialStatus },
      }),
    toRecommendationDto,
  );

  if (!result.ok) return result.response;
  return jsonResponse(result.data);
}

/** Conversion d'une recommandation (état séparé, reste inactive). */
export async function handleMatchingConvert(
  deps: MatchingDependencies,
  id: string,
): Promise<Response> {
  const auth = await authorize(deps);
  if (!auth.ok) return auth.response;

  if (!isUuid(id)) {
    return errorResponse(404, NOT_FOUND_MESSAGE);
  }

  const result = await runMatching(
    deps,
    auth.auth,
    (accessToken) =>
      deps.callMatching({
        method: "POST",
        path: upstreamPath(`/recommendations/${id}/convert/`),
        accessToken,
      }),
    toRecommendationDto,
  );

  if (!result.ok) return result.response;
  return jsonResponse(result.data);
}

/** Rejet d'une recommandation : crée une exclusion active. */
export async function handleMatchingReject(
  deps: MatchingDependencies,
  id: string,
  request: Request,
): Promise<Response> {
  const auth = await authorize(deps);
  if (!auth.ok) return auth.response;

  if (!isUuid(id)) {
    return errorResponse(404, NOT_FOUND_MESSAGE);
  }

  const body = await readJsonBody(request);
  if (!body) return errorResponse(400, INVALID_BODY_MESSAGE);

  const reasonId = body.reason_id;
  if (typeof reasonId !== "string" || !isUuid(reasonId)) {
    return errorResponse(400, INVALID_DATA_MESSAGE);
  }

  let comment: string | undefined;
  if (body.comment !== undefined && body.comment !== null) {
    if (typeof body.comment !== "string") {
      return errorResponse(400, INVALID_DATA_MESSAGE);
    }
    if (body.comment.length > MAX_COMMENT_LENGTH) {
      return errorResponse(400, INVALID_DATA_MESSAGE);
    }
    comment = body.comment;
  }

  const result = await runMatching(
    deps,
    auth.auth,
    (accessToken) =>
      deps.callMatching({
        method: "POST",
        path: upstreamPath(`/recommendations/${id}/reject/`),
        accessToken,
        body: {
          reason_id: reasonId,
          ...(comment !== undefined ? { comment } : {}),
        },
      }),
    (data) => {
      const payload = record(data);
      return {
        recommendation: toRecommendationDto(payload.recommendation),
        exclusion: toExclusionDto(payload.exclusion),
      };
    },
  );

  if (!result.ok) return result.response;
  return jsonResponse(result.data, 201);
}

/** Annulation d'une exclusion active. */
export async function handleMatchingCancelExclusion(
  deps: MatchingDependencies,
  id: string,
): Promise<Response> {
  const auth = await authorize(deps);
  if (!auth.ok) return auth.response;

  if (!isUuid(id)) {
    return errorResponse(404, NOT_FOUND_MESSAGE);
  }

  const result = await runMatching(
    deps,
    auth.auth,
    (accessToken) =>
      deps.callMatching({
        method: "POST",
        path: upstreamPath(`/exclusions/${id}/cancel/`),
        accessToken,
      }),
    toExclusionDto,
  );

  if (!result.ok) return result.response;
  return jsonResponse(result.data);
}

/** Motifs de rejet visibles par l'agence authentifiée. */
export async function handleMatchingRejectionReasons(
  deps: MatchingDependencies,
): Promise<Response> {
  const auth = await authorize(deps);
  if (!auth.ok) return auth.response;

  const result = await runMatching(
    deps,
    auth.auth,
    (accessToken) =>
      deps.callMatching({
        method: "GET",
        path: upstreamPath("/rejection-reasons/"),
        accessToken,
      }),
    (data) =>
      (Array.isArray(data) ? data : []).map(toReasonDto),
  );

  if (!result.ok) return result.response;
  return jsonResponse(result.data);
}
