import type {
  ActiveDemand,
  AvailableProperty,
  Client,
  ClientForm,
  ClientStatus,
  ClientType,
  DemandForm,
  DemandTransaction,
  FollowUpStatus,
} from "@/app/manager/clients/types";
import type {
  PropertiesData,
  Property,
  PropertyForm,
  Status,
} from "@/app/manager/properties/types";
import type {
  Visit,
  VisitForm,
  VisitOptions,
  VisitStatus,
  VisitType,
} from "@/app/manager/visits/types";

import type {
  ClientDto,
  PropertyDto,
  SearchProfileDto,
  VisitDto,
} from "./mappers";

/* ---------- Vocabulaires approuvés ---------- */

export const PROPERTY_TYPE_OPTIONS = [
  { value: "apartment", label: "Appartement" },
  { value: "villa", label: "Villa" },
  { value: "house", label: "Maison" },
  { value: "land", label: "Terrain" },
  { value: "commercial", label: "Local commercial" },
  { value: "office", label: "Bureau" },
] as const;

export const TRANSACTION_OPTIONS = [
  { value: "sale", label: "Vente" },
  { value: "rent", label: "Location" },
] as const;

export const PROPERTY_STATUS_OPTIONS = [
  { value: "available", label: "Disponible" },
  { value: "reserved", label: "Réservé" },
  { value: "negotiating", label: "En négociation" },
  { value: "sold", label: "Vendu" },
  { value: "rented", label: "Loué" },
  { value: "archived", label: "Archivé" },
] as const;

export const CLIENT_TYPE_OPTIONS = [
  { value: "acheteur", label: "Acheteur" },
  { value: "locataire", label: "Locataire" },
  { value: "propriétaire", label: "Propriétaire" },
] as const;

export const CLIENT_STATUS_OPTIONS = [
  { value: "En attente", label: "En attente" },
  { value: "En négociation", label: "En négociation" },
  { value: "Satisfait", label: "Satisfait" },
] as const;

export const FOLLOW_UP_OPTIONS = [
  { value: "Nouveau", label: "Nouveau" },
  { value: "En cours", label: "En cours" },
  { value: "À relancer", label: "À relancer" },
  { value: "Converti", label: "Converti" },
] as const;

export const VISIT_TYPE_OPTIONS: readonly VisitType[] = [
  "Visite",
  "RDV",
  "Relance",
  "Réunion",
];

export const VISIT_STATUS_OPTIONS: readonly VisitStatus[] = [
  "À confirmer",
  "Confirmée",
  "Terminée",
  "Annulée",
];

const PROPERTY_TYPE_LABELS: Record<string, string> = {
  apartment: "Appartement",
  villa: "Villa",
  house: "Maison",
  land: "Terrain",
  commercial: "Local commercial",
  office: "Bureau",
};

const CLIENT_STATUS_LABELS: readonly ClientStatus[] = [
  "En attente",
  "En négociation",
  "Satisfait",
];

const CLIENT_TYPE_LABELS: readonly ClientType[] = [
  "acheteur",
  "locataire",
  "propriétaire",
];

const FOLLOW_UP_LABELS: readonly FollowUpStatus[] = [
  "Nouveau",
  "En cours",
  "À relancer",
  "Converti",
];

const VISIT_TYPE_LABELS: readonly VisitType[] = [
  "Visite",
  "RDV",
  "Relance",
  "Réunion",
];

const VISIT_STATUS_LABELS: readonly VisitStatus[] = [
  "À confirmer",
  "Confirmée",
  "Terminée",
  "Annulée",
];

/* ---------- Helpers de conversion ---------- */

function propertyStatusLabel(value: string): Status {
  const match = PROPERTY_STATUS_OPTIONS.find(
    (option) => option.value === value,
  );
  return match ? (match.label as Status) : "Disponible";
}

function asClientType(value: string): ClientType {
  return CLIENT_TYPE_LABELS.includes(value as ClientType)
    ? (value as ClientType)
    : "acheteur";
}

function asClientStatus(value: string): ClientStatus {
  return CLIENT_STATUS_LABELS.includes(value as ClientStatus)
    ? (value as ClientStatus)
    : "En attente";
}

function asFollowUp(value: string): FollowUpStatus {
  return FOLLOW_UP_LABELS.includes(value as FollowUpStatus)
    ? (value as FollowUpStatus)
    : "Nouveau";
}

function asVisitType(value: string): VisitType {
  return VISIT_TYPE_LABELS.includes(value as VisitType)
    ? (value as VisitType)
    : "Visite";
}

function asVisitStatus(value: string): VisitStatus {
  return VISIT_STATUS_LABELS.includes(value as VisitStatus)
    ? (value as VisitStatus)
    : "À confirmer";
}

function transactionLabel(code: string): DemandTransaction {
  return code === "rent" ? "Location" : "Vente";
}

function optionalNumber(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

function optionalInteger(value: string): number | null {
  const parsed = optionalNumber(value);
  return parsed === null ? null : Math.trunc(parsed);
}

/* ---------- Biens ---------- */

export function toProperty(dto: PropertyDto): Property {
  return {
    id: dto.id,
    reference: dto.reference,
    typeCode: dto.propertyType,
    type:
      dto.propertyTypeLabel ||
      PROPERTY_TYPE_LABELS[dto.propertyType] ||
      dto.propertyType,
    transactionCode: dto.transactionType === "rent" ? "rent" : "sale",
    transaction: transactionLabel(dto.transactionType),
    price: dto.price,
    address: dto.address,
    city: dto.city,
    zone: dto.zone,
    surface: dto.surface,
    rooms: dto.rooms,
    bedrooms: dto.bedrooms,
    agent: dto.agentName,
    photoCount: dto.photoCount,
    statusCode: dto.status,
    status: propertyStatusLabel(dto.status),
  };
}

export function toPropertiesData(rows: PropertyDto[]): PropertiesData {
  const properties = rows.map(toProperty);
  const counts: Record<Status, number> = {
    Disponible: 0,
    Réservé: 0,
    "En négociation": 0,
    Vendu: 0,
    Loué: 0,
    Archivé: 0,
  };

  for (const property of properties) {
    counts[property.status] += 1;
  }

  return { properties, counts };
}

export function toPropertyPayload(
  form: PropertyForm,
): Record<string, unknown> {
  return {
    reference: form.reference.trim(),
    property_type: form.propertyType,
    transaction_type: form.transactionType,
    price: Number(form.price),
    address: form.address.trim(),
    city: form.city.trim(),
    zone: form.zone.trim(),
    surface: optionalNumber(form.surface),
    rooms: optionalInteger(form.rooms),
    bedrooms: optionalInteger(form.bedrooms),
    status: form.status,
  };
}

export function formatPrice(
  price: number,
  transactionCode: "sale" | "rent",
): string {
  const amount = `${price.toLocaleString("fr-FR")} DA`;
  return transactionCode === "rent" ? `${amount} / mois` : amount;
}

export function formatLocation(property: Property): string {
  return [property.zone, property.city].filter(Boolean).join(", ");
}

/* ---------- Clients ---------- */

export function toClient(dto: ClientDto): Client {
  return {
    id: dto.id,
    name: dto.name,
    email: dto.email,
    phone: dto.phone,
    type: asClientType(dto.clientType),
    typeLabel:
      dto.clientTypeLabel ||
      CLIENT_TYPE_OPTIONS.find(
        (option) => option.value === dto.clientType,
      )?.label ||
      dto.clientType,
    status: asClientStatus(dto.commercialStatus),
    followUpStatus: asFollowUp(dto.followUpStatus),
    notes: dto.notes,
    agent: dto.createdByName,
  };
}

export function toClientPayload(
  form: ClientForm,
): Record<string, unknown> {
  return {
    name: form.name.trim(),
    email: form.email.trim(),
    phone: form.phone.trim(),
    client_type: form.type,
    commercial_status: form.status,
    follow_up_status: form.followUpStatus,
    notes: form.notes.trim(),
  };
}

/* ---------- Profils de recherche ---------- */

export function toSearchProfile(dto: SearchProfileDto): ActiveDemand {
  return {
    id: dto.id,
    clientId: dto.clientId,
    clientName: dto.clientName,
    transaction: transactionLabel(dto.transactionType),
    transactionCode: dto.transactionType === "rent" ? "rent" : "sale",
    propertyType: dto.propertyType,
    propertyTypeLabel:
      dto.propertyTypeLabel ||
      PROPERTY_TYPE_LABELS[dto.propertyType] ||
      dto.propertyType,
    city: dto.city,
    budget: dto.budget,
    surface: dto.surfaceMin ?? 0,
    rooms: dto.roomsMin ?? 0,
    notes: dto.notes,
  };
}

export function toSearchProfilePayload(
  form: DemandForm,
  clientId?: string,
): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    transaction_type: form.transactionCode,
    property_type: form.propertyType,
    city: form.city.trim(),
    budget: Number(form.budget),
    surface_min: optionalNumber(form.surface),
    rooms_min: optionalInteger(form.rooms),
    notes: form.notes.trim(),
  };

  if (clientId) payload.client = clientId;
  return payload;
}

export function toAvailableProperty(dto: PropertyDto): AvailableProperty {
  return {
    id: dto.id,
    ref: dto.reference,
    transaction: transactionLabel(dto.transactionType),
    transactionCode: dto.transactionType === "rent" ? "rent" : "sale",
    propertyType: dto.propertyType,
    propertyTypeLabel:
      dto.propertyTypeLabel ||
      PROPERTY_TYPE_LABELS[dto.propertyType] ||
      dto.propertyType,
    city: dto.city,
    price: dto.price,
    surface: dto.surface ?? 0,
    rooms: dto.rooms ?? 0,
    status: "Disponible",
  };
}

/* ---------- Visites ---------- */

export function toVisit(dto: VisitDto): Visit {
  return {
    id: dto.id,
    clientId: dto.clientId,
    clientName: dto.clientName,
    propertyId: dto.propertyId,
    propertyReference: dto.propertyReference,
    scheduledDate: dto.scheduledDate,
    scheduledTime: dto.scheduledTime.slice(0, 5),
    durationMinutes: dto.durationMinutes,
    visitType: asVisitType(dto.visitType),
    status: asVisitStatus(dto.status),
    notes: dto.notes,
  };
}

export function toVisitPayload(form: VisitForm): Record<string, unknown> {
  return {
    client: form.clientId,
    property: form.propertyId || null,
    scheduled_date: form.scheduledDate,
    scheduled_time: form.scheduledTime,
    duration_minutes: Number(form.durationMinutes),
    visit_type: form.visitType,
    status: form.status,
    notes: form.notes.trim(),
  };
}

export function toVisitOptions(
  clients: ClientDto[],
  properties: PropertyDto[],
): VisitOptions {
  return {
    clients: clients.map((client) => ({
      id: client.id,
      label: client.name,
    })),
    properties: properties.map((property) => ({
      id: property.id,
      label: `${property.reference} · ${property.propertyTypeLabel}`,
    })),
  };
}
