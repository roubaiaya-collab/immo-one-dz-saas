const DEFAULT_TIMEOUT_MS = 5_000;

export class MatchingServiceError extends Error {
  readonly status: number;

  constructor(message: string, status = 503) {
    super(message);
    this.name = "MatchingServiceError";
    this.status = status;
  }
}

export interface MatchingRequest {
  method: "GET" | "POST" | "PATCH";
  path: string;
  accessToken: string;
  body?: unknown;
}

export interface MatchingResponse {
  status: number;
  data: unknown;
}

function timeoutMs(): number {
  const parsed = Number(process.env.MATCHING_TIMEOUT_MS);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_TIMEOUT_MS;
}

function matchingBaseUrl(): string {
  const base = process.env.MATCHING_API_URL;
  if (!base) {
    throw new MatchingServiceError(
      "Le service de matching n'est pas configuré.",
      503,
    );
  }
  return base.replace(/\/+$/, "");
}

/**
 * Client HTTP serveur uniquement. Le jeton d'accès de l'utilisateur reste en
 * mémoire du processus Next.js et n'est jamais renvoyé au navigateur. Le
 * service Matching déduit l'agence et l'utilisateur du jeton validé : aucune
 * valeur d'identité ou de propriété n'est transmise ici.
 */
export async function matchingRequest({
  method,
  path,
  accessToken,
  body,
}: MatchingRequest): Promise<MatchingResponse> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs());

  try {
    const response = await fetch(`${matchingBaseUrl()}${path}`, {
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
    throw new MatchingServiceError(
      "Le service de matching est temporairement indisponible. Réessayez plus tard.",
      503,
    );
  } finally {
    clearTimeout(timer);
  }
}
