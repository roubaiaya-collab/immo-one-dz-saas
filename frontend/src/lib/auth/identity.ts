import { isUserRole } from "./roles";
import type { SessionUser } from "./session";

const DEFAULT_IDENTITY_URL = "http://127.0.0.1:8000";
const DEFAULT_TIMEOUT_MS = 8000;

export interface IdentityTokens {
  access: string;
  refresh: string;
}

interface IdentityProfile {
  id: string;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  role: string;
  agency: { id: string; name: string; status: string } | null;
}

export interface IdentityEmployee {
  id: string;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  role: string;
  is_active: boolean;
}

export class IdentityError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "IdentityError";
    this.status = status;
  }
}

function identityUrl(path: string): string {
  const base = (
    process.env.IDENTITY_API_URL || DEFAULT_IDENTITY_URL
  ).replace(/\/+$/, "");
  return `${base}${path}`;
}

function timeoutMs(): number {
  const parsed = Number(process.env.IDENTITY_TIMEOUT_MS);
  return Number.isFinite(parsed) && parsed > 0
    ? parsed
    : DEFAULT_TIMEOUT_MS;
}

async function identityFetch(
  path: string,
  init: RequestInit,
  timeoutOverrideMs?: number,
): Promise<{ response: Response; data: unknown }> {
  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(),
    timeoutOverrideMs ?? timeoutMs(),
  );

  try {
    const response = await fetch(identityUrl(path), {
      ...init,
      cache: "no-store",
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        ...(init.headers ?? {}),
      },
    });

    let data: unknown = null;
    try {
      data = await response.json();
    } catch {
      data = null;
    }

    return { response, data };
  } catch {
    throw new IdentityError(
      "Le service d'authentification est injoignable. Vérifiez qu'il est démarré.",
      503,
    );
  } finally {
    clearTimeout(timer);
  }
}

function errorMessage(status: number, data: unknown): string {
  const detail =
    data && typeof data === "object" && "detail" in data
      ? String((data as { detail: unknown }).detail)
      : "";

  if (status === 401) {
    if (/agence/i.test(detail)) {
      return "L'agence de ce compte n'est pas active. Contactez l'administrateur.";
    }
    return "Adresse e-mail ou mot de passe incorrect.";
  }
  if (status === 400) {
    return "Identifiants invalides. Vérifiez votre adresse e-mail et votre mot de passe.";
  }
  if (status === 429) {
    return "Trop de tentatives. Réessayez dans quelques instants.";
  }
  return "La connexion a échoué. Réessayez.";
}

export async function loginWithIdentity(
  identifier: string,
  password: string,
): Promise<IdentityTokens> {
  const { response, data } = await identityFetch("/api/v1/auth/login/", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: identifier, password }),
  });

  if (!response.ok) {
    throw new IdentityError(errorMessage(response.status, data), response.status);
  }

  const tokens = data as Partial<IdentityTokens> | null;
  if (!tokens?.access || !tokens.refresh) {
    throw new IdentityError("Réponse inattendue du service d'authentification.", 502);
  }

  return { access: tokens.access, refresh: tokens.refresh };
}

export async function fetchIdentityProfile(
  accessToken: string,
): Promise<IdentityProfile> {
  const { response, data } = await identityFetch("/api/v1/auth/me/", {
    method: "GET",
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!response.ok) {
    throw new IdentityError(
      "Impossible de lire le profil de l'utilisateur connecté.",
      response.status === 401 ? 401 : 502,
    );
  }

  return data as IdentityProfile;
}

export async function fetchAgencyEmployees(
  accessToken: string,
  timeoutOverrideMs?: number,
): Promise<IdentityEmployee[]> {
  const { response, data } = await identityFetch(
    "/api/v1/employees/",
    {
      method: "GET",
      headers: { Authorization: `Bearer ${accessToken}` },
    },
    timeoutOverrideMs,
  );

  if (!response.ok) {
    throw new IdentityError(
      "L'annuaire des employés est indisponible.",
      response.status === 403 ? 403 : 503,
    );
  }

  return Array.isArray(data) ? (data as IdentityEmployee[]) : [];
}

function readAccessToken(data: unknown): string | null {
  if (!data || typeof data !== "object" || !("access" in data)) {
    return null;
  }
  const access = (data as { access?: unknown }).access;
  return typeof access === "string" && access ? access : null;
}

const refreshInFlight = new Map<string, Promise<{ access: string }>>();

async function performRefresh(
  refreshToken: string,
): Promise<{ access: string }> {
  const { response, data } = await identityFetch("/api/v1/auth/refresh/", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refresh: refreshToken }),
  });

  if (response.status === 400 || response.status === 401) {
    throw new IdentityError(
      "Votre session a expiré. Veuillez vous reconnecter.",
      401,
    );
  }
  if (!response.ok) {
    throw new IdentityError(
      "Le service d'authentification est temporairement indisponible.",
      503,
    );
  }

  const access = readAccessToken(data);
  if (!access) {
    throw new IdentityError(
      "Réponse inattendue du service d'authentification.",
      502,
    );
  }

  return { access };
}

/**
 * Rafraîchit un jeton d'accès. Les appels concurrents portant sur le même
 * refresh token partagent la même requête au sein du processus Next.js.
 */
export function refreshWithIdentity(
  refreshToken: string,
): Promise<{ access: string }> {
  const existing = refreshInFlight.get(refreshToken);
  if (existing) return existing;

  const promise = performRefresh(refreshToken).finally(() => {
    refreshInFlight.delete(refreshToken);
  });
  refreshInFlight.set(refreshToken, promise);
  return promise;
}

/** Durée de vie réelle du jeton d'accès, lue sans le vérifier. */
export function accessTokenExpiry(accessToken: string): number {
  const fallback = Date.now() + 14 * 60 * 1000;
  const payload = accessToken.split(".")[1];
  if (!payload) return fallback;

  try {
    const normalized = payload.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized.padEnd(
      normalized.length + ((4 - (normalized.length % 4)) % 4),
      "=",
    );
    const decoded = JSON.parse(atob(padded)) as { exp?: unknown };
    return typeof decoded.exp === "number" ? decoded.exp * 1000 : fallback;
  } catch {
    return fallback;
  }
}

export function toSessionUser(profile: IdentityProfile): SessionUser {
  if (!isUserRole(profile.role)) {
    throw new IdentityError(
      "Rôle utilisateur non reconnu. Contactez l'administrateur.",
      502,
    );
  }

  const displayName =
    [profile.first_name, profile.last_name].filter(Boolean).join(" ").trim() ||
    profile.username;

  return {
    id: profile.id,
    username: profile.username,
    email: profile.email,
    displayName,
    role: profile.role,
    agency: profile.agency
      ? { id: profile.agency.id, name: profile.agency.name }
      : null,
  };
}
