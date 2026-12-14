import {
  mapClient,
  mapProperty,
  mapSearchProfile,
  mapVisit,
} from "@/lib/api/mappers";
import type { UserRole } from "@/lib/auth/roles";
import type { SessionPayload, SessionUser } from "@/lib/auth/session";

import {
  BffHttpError,
  FORBIDDEN_MESSAGE,
  INVALID_BODY_MESSAGE,
  NOT_FOUND_MESSAGE,
  SERVICE_UNAVAILABLE_MESSAGE,
  SESSION_EXPIRED_MESSAGE,
  UNAUTHENTICATED_MESSAGE,
  errorResponse,
  jsonResponse,
  mapUpstreamError,
} from "./bff-errors";
import {
  type BffAction,
  type BffResource,
  canAccessResource,
} from "./bff-permissions";
import {
  type Payload,
  sanitizeClientPayload,
  sanitizePropertyPayload,
  sanitizeSearchProfilePayload,
  sanitizeVisitPayload,
} from "./bff-payloads";
import type { PropertyRequest, PropertyResponse } from "./property-service";
import { shouldRefresh, type RefreshResult } from "./token-refresh";

export interface BffDependencies {
  getSession(): Promise<SessionPayload | null>;
  refresh(session: SessionPayload): Promise<RefreshResult>;
  saveSession(session: SessionPayload): Promise<void>;
  clearSession(): Promise<void>;
  callProperty(request: PropertyRequest): Promise<PropertyResponse>;
  resolveNames(
    accessToken: string,
    ids: string[],
    role: UserRole,
    self: SessionUser,
  ): Promise<Map<string, string>>;
  now(): number;
}

export interface BffRequestInput {
  request: Request;
  resource: BffResource;
  action: BffAction;
  id?: string;
  deps: BffDependencies;
}

interface ResourceConfig {
  collectionPath: string;
  itemPath: (id: string) => string;
  sanitize: (input: Payload, role: UserRole) => Payload;
  mapOne: (raw: unknown, names: Map<string, string>) => unknown;
  nameIds: (raw: unknown) => string[];
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const PROPERTY_FILTERS = [
  "status",
  "city",
  "property_type",
  "transaction_type",
] as const;

function idOf(raw: unknown, field: string): string | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const value = (raw as Record<string, unknown>)[field];
  return typeof value === "string" && value ? value : null;
}

const RESOURCES: Record<BffResource, ResourceConfig> = {
  properties: {
    collectionPath: "/api/v1/properties/",
    itemPath: (id) => `/api/v1/properties/${id}/`,
    sanitize: (input) => sanitizePropertyPayload(input),
    mapOne: (raw, names) => mapProperty(raw, names),
    nameIds: (raw) => {
      const id = idOf(raw, "agent_id");
      return id ? [id] : [];
    },
  },
  clients: {
    collectionPath: "/api/v1/crm/clients/",
    itemPath: (id) => `/api/v1/crm/clients/${id}/`,
    sanitize: sanitizeClientPayload,
    mapOne: (raw, names) => mapClient(raw, names),
    nameIds: (raw) => {
      const id = idOf(raw, "created_by_id");
      return id ? [id] : [];
    },
  },
  "search-profiles": {
    collectionPath: "/api/v1/crm/search-profiles/",
    itemPath: (id) => `/api/v1/crm/search-profiles/${id}/`,
    sanitize: (input) => sanitizeSearchProfilePayload(input),
    mapOne: (raw) => mapSearchProfile(raw),
    nameIds: () => [],
  },
  visits: {
    collectionPath: "/api/v1/crm/visits/",
    itemPath: (id) => `/api/v1/crm/visits/${id}/`,
    sanitize: (input) => sanitizeVisitPayload(input),
    mapOne: (raw, names) => mapVisit(raw, names),
    nameIds: (raw) => {
      const id = idOf(raw, "created_by_id");
      return id ? [id] : [];
    },
  },
};

async function parseJsonObject(request: Request): Promise<Payload> {
  const contentType = request.headers
    .get("content-type")
    ?.split(";")[0]
    ?.trim()
    .toLowerCase();

  if (contentType !== "application/json") {
    throw new BffHttpError(400, INVALID_BODY_MESSAGE);
  }

  let data: unknown;
  try {
    data = await request.json();
  } catch {
    throw new BffHttpError(400, INVALID_BODY_MESSAGE);
  }

  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new BffHttpError(400, INVALID_BODY_MESSAGE);
  }

  return data as Payload;
}

function collectionPathFor(
  resource: BffResource,
  request: Request,
): string {
  const base = RESOURCES[resource].collectionPath;
  if (resource !== "properties") return base;

  const url = new URL(request.url);
  const params = new URLSearchParams();
  for (const key of PROPERTY_FILTERS) {
    const value = url.searchParams.get(key);
    if (value) params.set(key, value);
  }

  const query = params.toString();
  return query ? `${base}?${query}` : base;
}

function methodFor(action: BffAction): PropertyRequest["method"] {
  if (action === "list") return "GET";
  if (action === "create") return "POST";
  if (action === "update") return "PATCH";
  return "DELETE";
}

async function clearSafely(deps: BffDependencies): Promise<void> {
  try {
    await deps.clearSession();
  } catch {
    // La session est de toute façon rejetée par la réponse 401.
  }
}

async function saveSafely(
  deps: BffDependencies,
  session: SessionPayload,
): Promise<void> {
  try {
    await deps.saveSession(session);
  } catch {
    // Un cookie non réécrit ne doit pas faire échouer la requête métier :
    // le prochain appel rafraîchira de nouveau le jeton.
  }
}

async function resolveNamesSafely(
  deps: BffDependencies,
  accessToken: string,
  ids: string[],
  session: SessionPayload,
): Promise<Map<string, string>> {
  try {
    return await deps.resolveNames(
      accessToken,
      ids,
      session.user.role,
      session.user,
    );
  } catch {
    return new Map();
  }
}

async function callPropertySafely(
  deps: BffDependencies,
  input: PropertyRequest,
): Promise<PropertyResponse | null> {
  try {
    return await deps.callProperty(input);
  } catch {
    return null;
  }
}

export async function handleBffRequest({
  request,
  resource,
  action,
  id,
  deps,
}: BffRequestInput): Promise<Response> {
  let session: SessionPayload | null;
  try {
    session = await deps.getSession();
  } catch {
    session = null;
  }

  if (!session) {
    return errorResponse(401, UNAUTHENTICATED_MESSAGE);
  }
  if (!session.user.agency) {
    return errorResponse(403, FORBIDDEN_MESSAGE);
  }
  if (!canAccessResource(session.user.role, resource, action)) {
    return errorResponse(403, FORBIDDEN_MESSAGE);
  }

  const config = RESOURCES[resource];
  const itemId = id ?? "";
  if (
    (action === "update" || action === "delete") &&
    (!itemId || !UUID_RE.test(itemId))
  ) {
    return errorResponse(404, NOT_FOUND_MESSAGE);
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
      // Le jeton est déjà expiré et Identity est indisponible : on préserve
      // la session mais la requête ne peut pas aboutir.
      return errorResponse(503, SERVICE_UNAVAILABLE_MESSAGE);
    }
  }

  let body: Payload | undefined;
  if (action === "create" || action === "update") {
    try {
      body = config.sanitize(
        await parseJsonObject(request),
        session.user.role,
      );
    } catch (error) {
      if (error instanceof BffHttpError) {
        return errorResponse(error.status, error.message, error.fields);
      }
      return errorResponse(400, INVALID_BODY_MESSAGE);
    }
  }

  const path =
    action === "list"
      ? collectionPathFor(resource, request)
      : action === "create"
        ? config.collectionPath
        : config.itemPath(itemId);

  const payload: PropertyRequest = {
    method: methodFor(action),
    path,
    accessToken,
    ...(body !== undefined ? { body } : {}),
  };

  let upstream = await callPropertySafely(deps, payload);
  if (!upstream) {
    return errorResponse(503, SERVICE_UNAVAILABLE_MESSAGE);
  }

  // Le jeton semblait valide mais Property le refuse : un seul rafraîchissement
  // forcé puis une seule nouvelle tentative.
  if (upstream.status === 401 && !refreshed) {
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

    upstream = await callPropertySafely(deps, {
      ...payload,
      accessToken,
    });
    if (!upstream) {
      return errorResponse(503, SERVICE_UNAVAILABLE_MESSAGE);
    }
  }

  if (upstream.status === 401) {
    await clearSafely(deps);
    return errorResponse(401, SESSION_EXPIRED_MESSAGE);
  }

  if (upstream.status < 200 || upstream.status >= 300) {
    const mapped = mapUpstreamError(upstream.status, upstream.data);
    return errorResponse(
      mapped.status,
      mapped.body.error,
      mapped.body.fields,
    );
  }

  if (action === "delete") {
    return new Response(null, {
      status: 204,
      headers: { "cache-control": "no-store" },
    });
  }

  if (action === "list") {
    const rows = Array.isArray(upstream.data) ? upstream.data : [];
    const ids = rows.flatMap((row) => config.nameIds(row));
    const names = await resolveNamesSafely(
      deps,
      accessToken,
      ids,
      session,
    );
    return jsonResponse(rows.map((row) => config.mapOne(row, names)));
  }

  const names = await resolveNamesSafely(
    deps,
    accessToken,
    config.nameIds(upstream.data),
    session,
  );
  return jsonResponse(
    config.mapOne(upstream.data, names),
    upstream.status,
  );
}
