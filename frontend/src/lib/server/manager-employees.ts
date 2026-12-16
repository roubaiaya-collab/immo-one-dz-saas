import {
  IdentityError,
  IdentityValidationError,
  type IdentityEmployee,
  type IdentityEmployeeCreatePayload,
  type IdentityEmployeeUpdatePayload,
} from "@/lib/auth/identity";
import type { UserRole } from "@/lib/auth/roles";
import type { SessionPayload } from "@/lib/auth/session";

import {
  BffHttpError,
  BffValidationError,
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
 * Rôles autorisés à consulter l'annuaire de leur agence. Cette liste reflète
 * `IsManagerOrAdmin` côté Identity : un manager peut lire, jamais modifier.
 */
export const EMPLOYEE_DIRECTORY_ROLES: readonly UserRole[] = [
  "admin",
  "manager",
];

/**
 * Rôles autorisés à créer, modifier ou activer un employé. Cette liste reflète
 * `IsAgencyAdmin` côté Identity ; le BFF ne l'élargit pas.
 */
export const EMPLOYEE_MANAGEMENT_ROLES: readonly UserRole[] = ["admin"];

/** Rôles acceptés par `EmployeeCreateSerializer.validate_role` côté Identity. */
export const EMPLOYEE_ROLES: readonly string[] = [
  "admin",
  "manager",
  "agent",
];

const CREATE_FIELDS = [
  "username",
  "email",
  "first_name",
  "last_name",
  "role",
  "password",
] as const;

const UPDATE_FIELDS = ["email", "first_name", "last_name", "role"] as const;

export interface EmployeeDto {
  id: string;
  username: string;
  email: string;
  firstName: string;
  lastName: string;
  displayName: string;
  role: string;
  isActive: boolean;
  dateJoined: string | null;
}

export interface ManagerEmployeesResponse {
  employees: EmployeeDto[];
  canManage: boolean;
}

export interface ManagerEmployeesDependencies {
  getSession(): Promise<SessionPayload | null>;
  refresh(session: SessionPayload): Promise<RefreshResult>;
  saveSession(session: SessionPayload): Promise<void>;
  clearSession(): Promise<void>;
  listEmployees(accessToken: string): Promise<IdentityEmployee[]>;
  createEmployee(
    accessToken: string,
    payload: IdentityEmployeeCreatePayload,
  ): Promise<IdentityEmployee>;
  updateEmployee(
    accessToken: string,
    id: string,
    payload: IdentityEmployeeUpdatePayload,
  ): Promise<IdentityEmployee>;
  setEmployeeActive(
    accessToken: string,
    id: string,
    active: boolean,
  ): Promise<IdentityEmployee>;
  now(): number;
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function toEmployeeDto(raw: IdentityEmployee): EmployeeDto {
  const firstName = text(raw.first_name);
  const lastName = text(raw.last_name);
  const username = text(raw.username);

  return {
    id: text(raw.id),
    username,
    email: text(raw.email),
    firstName,
    lastName,
    displayName:
      [firstName, lastName].filter(Boolean).join(" ") ||
      username ||
      "Employé",
    role: text(raw.role),
    isActive: raw.is_active === true,
    dateJoined: text(raw.date_joined) || null,
  };
}

async function clearSafely(deps: ManagerEmployeesDependencies): Promise<void> {
  try {
    await deps.clearSession();
  } catch {
    // La session est de toute façon rejetée par la réponse 401.
  }
}

async function saveSafely(
  deps: ManagerEmployeesDependencies,
  session: SessionPayload,
): Promise<void> {
  try {
    await deps.saveSession(session);
  } catch {
    // Un cookie non réécrit ne doit pas faire échouer la lecture : le
    // prochain appel rafraîchira de nouveau le jeton.
  }
}

type Authorized =
  | {
      ok: true;
      session: SessionPayload;
      accessToken: string;
      refreshed: boolean;
    }
  | { ok: false; response: Response };

/**
 * Vérifie la session, l'agence et le rôle autorisé, puis rafraîchit le jeton
 * s'il approche de l'expiration. Aucune agence n'est lue depuis la requête HTTP.
 */
async function authorize(
  deps: ManagerEmployeesDependencies,
  roles: readonly UserRole[],
): Promise<Authorized> {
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
  if (!roles.includes(session.user.role)) {
    return { ok: false, response: errorResponse(403, FORBIDDEN_MESSAGE) };
  }

  const now = deps.now();
  let accessToken = session.accessToken;
  let refreshed = false;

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
      refreshed = true;
    } else if (session.accessExpiresAt <= now) {
      return {
        ok: false,
        response: errorResponse(503, SERVICE_UNAVAILABLE_MESSAGE),
      };
    }
  }

  return { ok: true, session, accessToken, refreshed };
}

/**
 * Sert l'annuaire des employés de l'agence du manager authentifié.
 *
 * L'agence n'est jamais lue depuis la requête HTTP : elle découle du jeton
 * porté par la session signée, qu'Identity applique dans son queryset.
 */
export async function handleManagerEmployees(
  deps: ManagerEmployeesDependencies,
): Promise<Response> {
  const auth = await authorize(deps, EMPLOYEE_DIRECTORY_ROLES);
  if (!auth.ok) return auth.response;

  let { session } = auth;
  let accessToken = auth.accessToken;
  let refreshed = auth.refreshed;
  let employees: IdentityEmployee[] | null = null;
  let failure: unknown = null;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      employees = await deps.listEmployees(accessToken);
      failure = null;
      break;
    } catch (error) {
      failure = error;
      const unauthorized =
        error instanceof IdentityError && error.status === 401;
      if (!unauthorized || refreshed) break;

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

  if (!employees) {
    if (failure instanceof IdentityError && failure.status === 401) {
      await clearSafely(deps);
      return errorResponse(401, SESSION_EXPIRED_MESSAGE);
    }
    if (failure instanceof IdentityError && failure.status === 403) {
      return errorResponse(403, FORBIDDEN_MESSAGE);
    }
    return errorResponse(503, SERVICE_UNAVAILABLE_MESSAGE);
  }

  return jsonResponse({
    employees: employees.map(toEmployeeDto),
    canManage: EMPLOYEE_MANAGEMENT_ROLES.includes(session.user.role),
  } satisfies ManagerEmployeesResponse);
}

function asBodyObject(body: unknown): Record<string, unknown> {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new BffValidationError(INVALID_DATA_MESSAGE);
  }
  return body as Record<string, unknown>;
}

function rejectUnknownFields(
  body: Record<string, unknown>,
  allowed: readonly string[],
): void {
  const fields: Record<string, string[]> = {};
  for (const key of Object.keys(body)) {
    if (!allowed.includes(key)) {
      fields[key] = ["Ce champ n'est pas autorisé."];
    }
  }
  if (Object.keys(fields).length > 0) {
    throw new BffValidationError(INVALID_DATA_MESSAGE, fields);
  }
}

type EmployeeCreateInput = IdentityEmployeeCreatePayload;
type EmployeeUpdateInput = IdentityEmployeeUpdatePayload;

/**
 * N'accepte que les champs de création prévus par Identity. L'agence, le rôle
 * technique, l'identifiant et le statut `is_active` ne sont jamais transmis.
 */
export function sanitizeEmployeeCreate(body: unknown): EmployeeCreateInput {
  const input = asBodyObject(body);
  rejectUnknownFields(input, CREATE_FIELDS);

  const fields: Record<string, string[]> = {};
  const username = text(input.username);
  const email = text(input.email);
  const role = text(input.role);
  // Le mot de passe n'est jamais rogné : les espaces peuvent être voulus.
  const password = typeof input.password === "string" ? input.password : "";

  if (!username) fields.username = ["Le nom d'utilisateur est obligatoire."];
  if (!email) fields.email = ["L'adresse e-mail est obligatoire."];
  if (!role) {
    fields.role = ["Le rôle est obligatoire."];
  } else if (!EMPLOYEE_ROLES.includes(role)) {
    fields.role = ["Rôle non autorisé."];
  }
  if (!password) {
    fields.password = ["Le mot de passe initial est obligatoire."];
  }

  if (Object.keys(fields).length > 0) {
    throw new BffValidationError(INVALID_DATA_MESSAGE, fields);
  }

  return {
    username,
    email,
    first_name: text(input.first_name),
    last_name: text(input.last_name),
    role,
    password,
  };
}

/**
 * N'accepte que les champs modifiables d'un employé. Le nom d'utilisateur,
 * le mot de passe, le statut actif et l'agence ne passent jamais par PATCH.
 */
export function sanitizeEmployeeUpdate(body: unknown): EmployeeUpdateInput {
  const input = asBodyObject(body);
  rejectUnknownFields(input, UPDATE_FIELDS);

  const fields: Record<string, string[]> = {};
  const payload: EmployeeUpdateInput = {};
  let provided = 0;

  if ("email" in input) {
    provided += 1;
    const email = text(input.email);
    if (!email) fields.email = ["L'adresse e-mail est obligatoire."];
    else payload.email = email;
  }
  if ("first_name" in input) {
    provided += 1;
    payload.first_name = text(input.first_name);
  }
  if ("last_name" in input) {
    provided += 1;
    payload.last_name = text(input.last_name);
  }
  if ("role" in input) {
    provided += 1;
    const role = text(input.role);
    if (!EMPLOYEE_ROLES.includes(role)) {
      fields.role = ["Rôle non autorisé."];
    } else {
      payload.role = role;
    }
  }

  if (provided === 0) {
    throw new BffValidationError("Aucune modification fournie.", {
      body: ["Aucune modification fournie."],
    });
  }
  if (Object.keys(fields).length > 0) {
    throw new BffValidationError(INVALID_DATA_MESSAGE, fields);
  }

  return payload;
}

function identityFailure(error: unknown): Response {
  if (error instanceof IdentityValidationError) {
    return errorResponse(error.status, error.message, error.fields);
  }
  if (error instanceof IdentityError) {
    if (error.status === 400) {
      return errorResponse(400, error.message || INVALID_DATA_MESSAGE);
    }
    if (error.status === 401) {
      return errorResponse(401, SESSION_EXPIRED_MESSAGE);
    }
    if (error.status === 403) {
      return errorResponse(403, FORBIDDEN_MESSAGE);
    }
    if (error.status === 404) {
      return errorResponse(404, NOT_FOUND_MESSAGE);
    }
  }
  return errorResponse(503, SERVICE_UNAVAILABLE_MESSAGE);
}

/**
 * Exécute une écriture Identity avec un seul rafraîchissement forcé sur 401.
 * Un 401 est émis avant tout effet de bord : réessayer ne duplique rien.
 */
async function runWrite(
  deps: ManagerEmployeesDependencies,
  auth: Extract<Authorized, { ok: true }>,
  successStatus: number,
  call: (accessToken: string) => Promise<IdentityEmployee>,
): Promise<Response> {
  let { session } = auth;
  let accessToken = auth.accessToken;
  let refreshed = auth.refreshed;
  let failure: unknown = null;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const employee = await call(accessToken);
      // Réponse reconstruite depuis toEmployeeDto : jamais de mot de passe
      // ni de hash, même si Identity en renvoyait un jour.
      return jsonResponse(toEmployeeDto(employee), successStatus);
    } catch (error) {
      failure = error;
      const unauthorized =
        error instanceof IdentityError && error.status === 401;
      if (!unauthorized || refreshed) break;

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

  if (failure instanceof IdentityError && failure.status === 401) {
    await clearSafely(deps);
    return errorResponse(401, SESSION_EXPIRED_MESSAGE);
  }

  return identityFailure(failure);
}

function validationResponse(error: unknown): Response | null {
  if (error instanceof BffHttpError) {
    return errorResponse(error.status, error.message, error.fields);
  }
  return null;
}

/** Création d'un employé par l'administrateur de l'agence connectée. */
export async function handleCreateEmployee(
  deps: ManagerEmployeesDependencies,
  body: unknown,
): Promise<Response> {
  const auth = await authorize(deps, EMPLOYEE_MANAGEMENT_ROLES);
  if (!auth.ok) return auth.response;

  let payload: EmployeeCreateInput;
  try {
    payload = sanitizeEmployeeCreate(body);
  } catch (error) {
    const response = validationResponse(error);
    if (response) return response;
    throw error;
  }

  return runWrite(deps, auth, 201, (accessToken) =>
    deps.createEmployee(accessToken, payload),
  );
}

/** Modification d'un employé de l'agence (identifiant issu du chemin seul). */
export async function handleUpdateEmployee(
  deps: ManagerEmployeesDependencies,
  id: string,
  body: unknown,
): Promise<Response> {
  const auth = await authorize(deps, EMPLOYEE_MANAGEMENT_ROLES);
  if (!auth.ok) return auth.response;

  let payload: EmployeeUpdateInput;
  try {
    payload = sanitizeEmployeeUpdate(body);
  } catch (error) {
    const response = validationResponse(error);
    if (response) return response;
    throw error;
  }

  return runWrite(deps, auth, 200, (accessToken) =>
    deps.updateEmployee(accessToken, id, payload),
  );
}

/** Activation ou désactivation d'un employé de l'agence. */
export async function handleSetEmployeeActive(
  deps: ManagerEmployeesDependencies,
  id: string,
  active: boolean,
): Promise<Response> {
  const auth = await authorize(deps, EMPLOYEE_MANAGEMENT_ROLES);
  if (!auth.ok) return auth.response;

  return runWrite(deps, auth, 200, (accessToken) =>
    deps.setEmployeeActive(accessToken, id, active),
  );
}
