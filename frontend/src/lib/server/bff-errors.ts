export const UNAUTHENTICATED_MESSAGE = "Authentification requise.";
export const SESSION_EXPIRED_MESSAGE =
  "Votre session a expiré. Veuillez vous reconnecter.";
export const FORBIDDEN_MESSAGE =
  "Vous n'avez pas les droits nécessaires pour cette action.";
export const NOT_FOUND_MESSAGE = "Ressource introuvable.";
export const INVALID_BODY_MESSAGE = "Corps de requête invalide.";
export const INVALID_DATA_MESSAGE = "Les données fournies sont invalides.";
export const SERVICE_UNAVAILABLE_MESSAGE =
  "Le service est temporairement indisponible. Réessayez plus tard.";

export interface BffErrorBody {
  error: string;
  fields: Record<string, string[]>;
}

export class BffHttpError extends Error {
  readonly status: number;
  readonly fields: Record<string, string[]>;

  constructor(
    status: number,
    message: string,
    fields: Record<string, string[]> = {},
  ) {
    super(message);
    this.name = "BffHttpError";
    this.status = status;
    this.fields = fields;
  }
}

export class BffValidationError extends BffHttpError {
  constructor(
    message: string = INVALID_DATA_MESSAGE,
    fields: Record<string, string[]> = {},
  ) {
    super(400, message, fields);
    this.name = "BffValidationError";
  }
}

function jsonHeaders(): HeadersInit {
  return {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
  };
}

export function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: jsonHeaders(),
  });
}

export function errorResponse(
  status: number,
  message: string,
  fields: Record<string, string[]> = {},
): Response {
  const body: BffErrorBody = { error: message, fields };
  return new Response(JSON.stringify(body), {
    status,
    headers: jsonHeaders(),
  });
}

function extractDetail(data: unknown): string | null {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return null;
  }
  const detail = (data as { detail?: unknown }).detail;
  if (typeof detail === "string" && detail.trim()) return detail;
  if (Array.isArray(detail)) {
    const messages = detail.filter(
      (item): item is string => typeof item === "string" && item.trim() !== "",
    );
    if (messages.length > 0) return messages.join(" ");
  }
  return null;
}

function pushField(
  result: Record<string, string[]>,
  key: string,
  value: unknown,
): void {
  if (Array.isArray(value)) {
    const messages = value.map((item) =>
      typeof item === "string" ? item : String(item),
    );
    if (messages.length > 0) result[key] = messages;
    return;
  }
  if (typeof value === "string") {
    if (value.trim()) result[key] = [value];
    return;
  }
  if (value && typeof value === "object") {
    for (const [nestedKey, nestedValue] of Object.entries(value)) {
      pushField(result, `${key}.${nestedKey}`, nestedValue);
    }
    return;
  }
  if (value != null) {
    result[key] = [String(value)];
  }
}

function toFieldMap(data: unknown): Record<string, string[]> {
  const result: Record<string, string[]> = {};
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return result;
  }
  for (const [key, value] of Object.entries(data)) {
    if (key === "detail") continue;
    pushField(result, key, value);
  }
  return result;
}

/**
 * Convertit une erreur DRF en format BFF stable. Les messages de validation
 * français du backend sont conservés quand ils existent.
 */
export function mapUpstreamError(
  status: number,
  data: unknown,
): { status: number; body: BffErrorBody } {
  const fields = toFieldMap(data);
  const detail = extractDetail(data);

  if (status === 400) {
    return {
      status: 400,
      body: {
        error: detail ?? INVALID_DATA_MESSAGE,
        fields,
      },
    };
  }
  if (status === 401) {
    return {
      status: 401,
      body: { error: SESSION_EXPIRED_MESSAGE, fields: {} },
    };
  }
  if (status === 403) {
    return {
      status: 403,
      body: { error: FORBIDDEN_MESSAGE, fields: {} },
    };
  }
  if (status === 404) {
    return {
      status: 404,
      body: { error: NOT_FOUND_MESSAGE, fields: {} },
    };
  }

  return {
    status: 503,
    body: { error: SERVICE_UNAVAILABLE_MESSAGE, fields: {} },
  };
}
