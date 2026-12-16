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
  date_joined?: string;
}

export type IdentityAgencyStatus = "pending" | "active" | "suspended";

export interface IdentityAgency {
  id: string;
  name: string;
  address: string;
  phone: string;
  email: string;
  status: string;
  created_at: string;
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
      response.status === 401
        ? 401
        : response.status === 403
          ? 403
          : 503,
    );
  }

  return Array.isArray(data) ? (data as IdentityEmployee[]) : [];
}

export interface IdentityEmployeeCreatePayload {
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  role: string;
  password: string;
}

export type IdentityEmployeeUpdatePayload = Partial<
  Pick<IdentityEmployee, "email" | "first_name" | "last_name" | "role">
>;

function employeeWriteError(
  response: Response,
  data: unknown,
  fallback: string,
): IdentityError {
  if (response.status === 400) {
    return new IdentityValidationError(
      upstreamMessage(data, fallback),
      fieldErrors(data),
    );
  }

  return new IdentityError(
    fallback,
    response.status === 401
      ? 401
      : response.status === 403
        ? 403
        : response.status === 404
          ? 404
          : 503,
  );
}

/**
 * Création d'un employé via Identity. L'agence n'est jamais transmise : elle
 * découle du jeton de l'administrateur porteur de la requête.
 */
export async function createEmployee(
  accessToken: string,
  payload: IdentityEmployeeCreatePayload,
): Promise<IdentityEmployee> {
  const { response, data } = await identityFetch("/api/v1/employees/", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw employeeWriteError(
      response,
      data,
      "La création de l'employé a échoué.",
    );
  }

  return data as IdentityEmployee;
}

export async function updateEmployee(
  accessToken: string,
  id: string,
  payload: IdentityEmployeeUpdatePayload,
): Promise<IdentityEmployee> {
  const { response, data } = await identityFetch(
    `/api/v1/employees/${encodeURIComponent(id)}/`,
    {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    },
  );

  if (!response.ok) {
    throw employeeWriteError(
      response,
      data,
      "La modification de l'employé a échoué.",
    );
  }

  return data as IdentityEmployee;
}

export async function setEmployeeActive(
  accessToken: string,
  id: string,
  active: boolean,
): Promise<IdentityEmployee> {
  const action = active ? "activate" : "deactivate";
  const { response, data } = await identityFetch(
    `/api/v1/employees/${encodeURIComponent(id)}/${action}/`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );

  if (!response.ok) {
    throw employeeWriteError(
      response,
      data,
      "La mise à jour du statut de l'employé a échoué.",
    );
  }

  return data as IdentityEmployee;
}

/**
 * Annuaire des agences de la plateforme. Réservé au super administrateur
 * côté Identity (`IsSuperAdmin`) ; le BFF ne fait que relayer.
 */
export async function fetchAgencies(
  accessToken: string,
  status?: string,
): Promise<IdentityAgency[]> {
  const query = status ? `?status=${encodeURIComponent(status)}` : "";
  const { response, data } = await identityFetch(
    `/api/v1/agencies/${query}`,
    {
      method: "GET",
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );

  if (!response.ok) {
    throw new IdentityError(
      "L'annuaire des agences est indisponible.",
      response.status === 401
        ? 401
        : response.status === 403
          ? 403
          : 503,
    );
  }

  if (Array.isArray(data)) {
    return data as IdentityAgency[];
  }

  const results =
    data && typeof data === "object" && "results" in data
      ? (data as { results?: unknown }).results
      : null;

  return Array.isArray(results) ? (results as IdentityAgency[]) : [];
}

/** Approuve (ou réactive) ou suspend une agence via son action Identity. */
export async function setAgencyStatus(
  accessToken: string,
  id: string,
  action: "approve" | "suspend",
): Promise<IdentityAgency> {
  const { response, data } = await identityFetch(
    `/api/v1/agencies/${encodeURIComponent(id)}/${action}/`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );

  if (!response.ok) {
    throw new IdentityError(
      "La mise à jour de l'agence a échoué.",
      response.status === 401
        ? 401
        : response.status === 403
          ? 403
          : response.status === 404
            ? 404
            : 503,
    );
  }

  return data as IdentityAgency;
}

export interface IdentityPlan {
  id: string;
  code: string;
  name: string;
  price: string;
  max_agents: number;
  max_properties: number;
}

export interface IdentitySubscription {
  plan: IdentityPlan | null;
  subscribed: boolean;
  started_at?: string | null;
  ends_at?: string | null;
  active_agents: number;
}

export type IdentityPaymentStatus = "pending" | "paid" | "failed";

export interface IdentityPayment {
  id: string;
  plan: string;
  plan_name: string;
  amount: string;
  status: string;
  provider: string;
  invoice_number: string;
  created_at: string;
  paid_at: string | null;
}

function upstreamMessage(data: unknown, fallback: string): string {
  if (Array.isArray(data)) {
    const messages = data.filter(
      (item): item is string =>
        typeof item === "string" && item.trim() !== "",
    );
    if (messages.length > 0) return messages.join(" ");
  }
  if (data && typeof data === "object" && !Array.isArray(data)) {
    const detail = (data as { detail?: unknown }).detail;
    if (typeof detail === "string" && detail.trim()) return detail;
  }
  return fallback;
}

function subscriptionError(
  response: Response,
  data: unknown,
  fallback: string,
): IdentityError {
  if (response.status === 400) {
    return new IdentityError(upstreamMessage(data, fallback), 400);
  }
  return new IdentityError(
    fallback,
    response.status === 401
      ? 401
      : response.status === 403
        ? 403
        : response.status === 404
          ? 404
          : 503,
  );
}

function listResults<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];

  const results =
    data && typeof data === "object" && "results" in data
      ? (data as { results?: unknown }).results
      : null;

  return Array.isArray(results) ? (results as T[]) : [];
}

/** Abonnement de l'agence du porteur du jeton (jamais une autre agence). */
export async function fetchSubscription(
  accessToken: string,
): Promise<IdentitySubscription> {
  const { response, data } = await identityFetch("/api/v1/subscription/", {
    method: "GET",
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!response.ok) {
    throw subscriptionError(
      response,
      data,
      "Les informations d'abonnement sont indisponibles.",
    );
  }

  return data as IdentitySubscription;
}

export async function fetchPlans(
  accessToken: string,
): Promise<IdentityPlan[]> {
  const { response, data } = await identityFetch("/api/v1/plans/", {
    method: "GET",
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!response.ok) {
    throw subscriptionError(
      response,
      data,
      "La liste des forfaits est indisponible.",
    );
  }

  return listResults<IdentityPlan>(data);
}

/** Paiements de l'agence (identifiants et montants réels, paiement simulé). */
export async function fetchPayments(
  accessToken: string,
): Promise<IdentityPayment[]> {
  const { response, data } = await identityFetch("/api/v1/payments/", {
    method: "GET",
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!response.ok) {
    throw subscriptionError(
      response,
      data,
      "L'historique des paiements est indisponible.",
    );
  }

  return listResults<IdentityPayment>(data);
}

export async function createPayment(
  accessToken: string,
  planCode: string,
): Promise<IdentityPayment> {
  const { response, data } = await identityFetch("/api/v1/payments/", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ plan: planCode }),
  });

  if (!response.ok) {
    throw subscriptionError(
      response,
      data,
      "La demande de forfait est refusée.",
    );
  }

  return data as IdentityPayment;
}

export async function simulatePayment(
  accessToken: string,
  id: string,
  result: "success" | "failure",
): Promise<IdentityPayment> {
  const { response, data } = await identityFetch(
    `/api/v1/payments/${encodeURIComponent(id)}/simulate/`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ result }),
    },
  );

  if (!response.ok) {
    throw subscriptionError(
      response,
      data,
      "Le paiement n'a pas pu être finalisé.",
    );
  }

  return data as IdentityPayment;
}

/** Abonnement réel d'une agence, réservé au super administrateur. */
export async function fetchAgencySubscription(
  accessToken: string,
  id: string,
): Promise<IdentitySubscription> {
  const { response, data } = await identityFetch(
    `/api/v1/agencies/${encodeURIComponent(id)}/subscription/`,
    {
      method: "GET",
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );

  if (!response.ok) {
    throw subscriptionError(
      response,
      data,
      "L'abonnement de l'agence est indisponible.",
    );
  }

  return data as IdentitySubscription;
}

export interface AgencyRegistrationPayload {
  agency_name: string;
  agency_address?: string;
  agency_phone?: string;
  agency_email?: string;
  admin_username: string;
  admin_email: string;
  admin_password: string;
}

export class IdentityValidationError extends IdentityError {
  readonly fields: Record<string, string[]>;

  constructor(message: string, fields: Record<string, string[]>) {
    super(message, 400);
    this.name = "IdentityValidationError";
    this.fields = fields;
  }
}

function fieldErrors(
  data: unknown,
): Record<string, string[]> {
  const fields: Record<string, string[]> = {};

  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return fields;
  }

  for (const [key, value] of Object.entries(data)) {
    if (key === "detail") continue;

    if (Array.isArray(value)) {
      const messages = value.filter(
        (item): item is string =>
          typeof item === "string" && item.trim() !== "",
      );
      if (messages.length > 0) fields[key] = messages;
    } else if (typeof value === "string" && value.trim()) {
      fields[key] = [value];
    }
  }

  return fields;
}

/**
 * Inscription publique d'une agence. Identity crée toujours l'agence en
 * attente et son administrateur ; aucun rôle ni statut n'est transmis.
 */
export async function registerAgency(
  payload: AgencyRegistrationPayload,
): Promise<IdentityAgency> {
  const { response, data } = await identityFetch(
    "/api/v1/agencies/register/",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
  );

  if (response.status === 400) {
    const fields = fieldErrors(data);

    throw new IdentityValidationError(
      "Certaines informations sont invalides.",
      fields,
    );
  }

  if (!response.ok) {
    throw new IdentityError(
      "L'inscription est temporairement indisponible.",
      response.status === 429 ? 429 : 503,
    );
  }

  return data as IdentityAgency;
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
