export interface ApiErrorBody {
  error?: unknown;
  fields?: unknown;
}

export class ApiError extends Error {
  readonly status: number;
  readonly fields: Record<string, string[]>;

  constructor(
    status: number,
    message: string,
    fields: Record<string, string[]> = {},
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.fields = fields;
  }
}

function readMessage(data: unknown, status: number): string {
  if (data && typeof data === "object" && "error" in data) {
    const message = (data as { error?: unknown }).error;
    if (typeof message === "string" && message.trim()) return message;
  }
  return `Erreur ${status}`;
}

function readFields(data: unknown): Record<string, string[]> {
  if (!data || typeof data !== "object" || !("fields" in data)) return {};

  const raw = (data as { fields?: unknown }).fields;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};

  const fields: Record<string, string[]> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (Array.isArray(value)) {
      const messages = value.filter(
        (item): item is string => typeof item === "string" && item.trim() !== "",
      );
      if (messages.length > 0) fields[key] = messages;
    }
  }
  return fields;
}

/**
 * Appelle uniquement le BFF Next.js (même origine). Le jeton de session reste
 * dans le cookie httpOnly : aucun jeton n'est manipulé par le navigateur.
 */
export async function bffRequest<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const response = await fetch(path, {
    ...init,
    cache: "no-store",
    credentials: "same-origin",
    headers: {
      Accept: "application/json",
      ...(init.body !== undefined
        ? { "Content-Type": "application/json" }
        : {}),
      ...(init.headers ?? {}),
    },
  });

  if (response.status === 204) {
    return undefined as T;
  }

  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    throw new ApiError(
      response.status,
      readMessage(data, response.status),
      readFields(data),
    );
  }

  return data as T;
}

export function apiErrorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback;
}

export function apiFieldErrors(
  error: unknown,
): Record<string, string[]> {
  return error instanceof ApiError ? error.fields : {};
}
