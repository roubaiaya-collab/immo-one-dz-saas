import type { UserRole } from "@/lib/auth/roles";

import { BffValidationError } from "./bff-errors";

export type Payload = Record<string, unknown>;

const PROPERTY_FIELDS = [
  "reference",
  "property_type",
  "transaction_type",
  "price",
  "address",
  "city",
  "zone",
  "surface",
  "rooms",
  "bedrooms",
  "status",
] as const;

const CLIENT_FIELDS = [
  "name",
  "email",
  "phone",
  "client_type",
  "commercial_status",
  "follow_up_status",
  "notes",
] as const;

const AGENT_CLIENT_FIELDS = ["follow_up_status", "notes"] as const;

const SEARCH_PROFILE_FIELDS = [
  "client",
  "transaction_type",
  "property_type",
  "city",
  "budget",
  "surface_min",
  "rooms_min",
  "notes",
] as const;

const VISIT_FIELDS = [
  "client",
  "property",
  "scheduled_date",
  "scheduled_time",
  "duration_minutes",
  "visit_type",
  "status",
  "notes",
] as const;

function pick(input: Payload, fields: readonly string[]): Payload {
  const result: Payload = {};
  for (const field of fields) {
    if (Object.prototype.hasOwnProperty.call(input, field)) {
      result[field] = input[field];
    }
  }
  return result;
}

export function sanitizePropertyPayload(input: Payload): Payload {
  return pick(input, PROPERTY_FIELDS);
}

export function sanitizeClientPayload(
  input: Payload,
  role: UserRole,
): Payload {
  if (role !== "agent") {
    return pick(input, CLIENT_FIELDS);
  }

  const allowed = new Set<string>(AGENT_CLIENT_FIELDS);
  const unexpected = Object.keys(input).filter((key) => !allowed.has(key));
  if (unexpected.length > 0) {
    const fields: Record<string, string[]> = {};
    for (const key of unexpected) {
      fields[key] = ["Ce champ n'est pas modifiable par un agent."];
    }
    throw new BffValidationError(
      "Un agent ne peut modifier que le statut de suivi et les notes du client.",
      fields,
    );
  }

  return pick(input, AGENT_CLIENT_FIELDS);
}

export function sanitizeSearchProfilePayload(input: Payload): Payload {
  return pick(input, SEARCH_PROFILE_FIELDS);
}

export function sanitizeVisitPayload(input: Payload): Payload {
  return pick(input, VISIT_FIELDS);
}
