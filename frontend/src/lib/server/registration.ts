import {
  IdentityError,
  IdentityValidationError,
  type AgencyRegistrationPayload,
  type IdentityAgency,
} from "@/lib/auth/identity";

import {
  INVALID_BODY_MESSAGE,
  INVALID_DATA_MESSAGE,
  SERVICE_UNAVAILABLE_MESSAGE,
  errorResponse,
  jsonResponse,
} from "./bff-errors";

export interface RegistrationDependencies {
  register(payload: AgencyRegistrationPayload): Promise<IdentityAgency>;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const REQUIRED_FIELDS = [
  "agency_name",
  "admin_username",
  "admin_email",
  "admin_password",
] as const;

const MAX_LENGTHS: Record<string, number> = {
  agency_name: 150,
  agency_address: 255,
  agency_phone: 30,
  agency_email: 254,
  admin_username: 150,
  admin_email: 254,
  admin_password: 256,
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

/**
 * Construit le payload d'inscription à partir d'une liste blanche stricte.
 * `role`, `status`, `agency`, `is_staff` ou tout autre champ privilégié
 * envoyé par le navigateur sont ignorés.
 */
export function toRegistrationPayload(
  input: Record<string, unknown>,
): AgencyRegistrationPayload {
  const text = (value: unknown): string =>
    typeof value === "string" ? value.trim() : "";

  const payload: AgencyRegistrationPayload = {
    agency_name: text(input.agency_name),
    admin_username: text(input.admin_username),
    admin_email: text(input.admin_email),
    admin_password:
      typeof input.admin_password === "string"
        ? input.admin_password
        : "",
  };

  const address = text(input.agency_address);
  if (address) payload.agency_address = address;

  const phone = text(input.agency_phone);
  if (phone) payload.agency_phone = phone;

  const email = text(input.agency_email);
  if (email) payload.agency_email = email;

  return payload;
}

export function validateRegistrationPayload(
  payload: AgencyRegistrationPayload,
): Record<string, string[]> {
  const errors: Record<string, string[]> = {};

  for (const field of REQUIRED_FIELDS) {
    if (!payload[field]?.trim()) {
      errors[field] = ["Ce champ est obligatoire."];
    }
  }

  for (const [field, max] of Object.entries(MAX_LENGTHS)) {
    const value = payload[field as keyof AgencyRegistrationPayload];
    if (typeof value === "string" && value.length > max) {
      errors[field] = [`Ce champ ne doit pas dépasser ${max} caractères.`];
    }
  }

  if (
    payload.admin_email &&
    !EMAIL_PATTERN.test(payload.admin_email)
  ) {
    errors.admin_email = ["Saisissez une adresse e-mail valide."];
  }
  if (
    payload.agency_email &&
    !EMAIL_PATTERN.test(payload.agency_email)
  ) {
    errors.agency_email = ["Saisissez une adresse e-mail valide."];
  }

  return errors;
}

/**
 * Inscription publique : ne lit ni ne crée de session. Identity reste seul
 * juge de l'unicité, des mots de passe et du statut `pending`.
 */
export async function handleAgencyRegistration({
  request,
  deps,
}: {
  request: Request;
  deps: RegistrationDependencies;
}): Promise<Response> {
  const contentType = request.headers
    .get("content-type")
    ?.split(";")[0]
    ?.trim()
    .toLowerCase();

  if (contentType !== "application/json") {
    return errorResponse(400, INVALID_BODY_MESSAGE);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse(400, INVALID_BODY_MESSAGE);
  }

  if (!isRecord(body)) {
    return errorResponse(400, INVALID_BODY_MESSAGE);
  }

  const payload = toRegistrationPayload(body);
  const errors = validateRegistrationPayload(payload);

  if (Object.keys(errors).length > 0) {
    return errorResponse(400, INVALID_DATA_MESSAGE, errors);
  }

  try {
    const agency = await deps.register(payload);

    return jsonResponse(
      {
        agency: {
          id: agency.id,
          name: agency.name,
          status: agency.status,
        },
      },
      201,
    );
  } catch (error) {
    if (error instanceof IdentityValidationError) {
      return errorResponse(
        400,
        error.message || INVALID_DATA_MESSAGE,
        error.fields,
      );
    }
    if (error instanceof IdentityError && error.status === 429) {
      return errorResponse(
        429,
        "Trop de tentatives. Réessayez dans quelques instants.",
      );
    }
    return errorResponse(503, SERVICE_UNAVAILABLE_MESSAGE);
  }
}
