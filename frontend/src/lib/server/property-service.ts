const DEFAULT_TIMEOUT_MS = 5_000;

export class PropertyServiceError extends Error {
  readonly status: number;

  constructor(message: string, status = 503) {
    super(message);
    this.name = "PropertyServiceError";
    this.status = status;
  }
}

export interface PropertyRequest {
  method: "GET" | "POST" | "PATCH" | "DELETE";
  path: string;
  accessToken: string;
  body?: unknown;
}

export interface PropertyResponse {
  status: number;
  data: unknown;
}

function timeoutMs(): number {
  const parsed = Number(process.env.PROPERTY_TIMEOUT_MS);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_TIMEOUT_MS;
}

function propertyBaseUrl(): string {
  const base = process.env.PROPERTY_API_URL;
  if (!base) {
    throw new PropertyServiceError(
      "Le service des biens n'est pas configuré.",
      503,
    );
  }
  return base.replace(/\/+$/, "");
}

/**
 * Client HTTP serveur uniquement. Le jeton d'accès reste en mémoire du
 * processus Next.js et n'est jamais renvoyé au navigateur.
 */
export async function propertyRequest({
  method,
  path,
  accessToken,
  body,
}: PropertyRequest): Promise<PropertyResponse> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs());

  try {
    const response = await fetch(`${propertyBaseUrl()}${path}`, {
      method,
      cache: "no-store",
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${accessToken}`,
        ...(body !== undefined
          ? { "Content-Type": "application/json" }
          : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });

    let data: unknown = null;
    if (response.status !== 204) {
      try {
        data = await response.json();
      } catch {
        data = null;
      }
    }

    return { status: response.status, data };
  } catch {
    throw new PropertyServiceError(
      "Le service des biens est temporairement indisponible. Réessayez plus tard.",
      503,
    );
  } finally {
    clearTimeout(timer);
  }
}
