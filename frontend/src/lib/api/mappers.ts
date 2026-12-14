type Raw = Record<string, unknown>;

export interface PropertyDto {
  id: string;
  reference: string;
  propertyType: string;
  propertyTypeLabel: string;
  transactionType: string;
  transactionLabel: string;
  price: number;
  address: string;
  city: string;
  zone: string;
  surface: number | null;
  rooms: number | null;
  bedrooms: number | null;
  status: string;
  statusLabel: string;
  agentId: string | null;
  agentName: string | null;
  photoCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ClientDto {
  id: string;
  name: string;
  email: string;
  phone: string;
  clientType: string;
  clientTypeLabel: string;
  commercialStatus: string;
  followUpStatus: string;
  notes: string;
  createdById: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
}

export interface SearchProfileDto {
  id: string;
  clientId: string;
  clientName: string;
  transactionType: string;
  transactionLabel: string;
  propertyType: string;
  propertyTypeLabel: string;
  city: string;
  budget: number;
  surfaceMin: number | null;
  roomsMin: number | null;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface VisitDto {
  id: string;
  clientId: string;
  clientName: string;
  propertyId: string | null;
  propertyReference: string | null;
  createdById: string;
  createdByName: string;
  scheduledDate: string;
  scheduledTime: string;
  durationMinutes: number;
  visitType: string;
  status: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

const PROPERTY_TYPE_LABELS: Record<string, string> = {
  apartment: "Appartement",
  villa: "Villa",
  house: "Maison",
  land: "Terrain",
  commercial: "Local commercial",
  office: "Bureau",
};

const TRANSACTION_LABELS: Record<string, string> = {
  sale: "Vente",
  rent: "Location",
};

const PROPERTY_STATUS_LABELS: Record<string, string> = {
  available: "Disponible",
  reserved: "Réservé",
  negotiating: "En négociation",
  sold: "Vendu",
  rented: "Loué",
  archived: "Archivé",
};

const CLIENT_TYPE_LABELS: Record<string, string> = {
  acheteur: "Acheteur",
  locataire: "Locataire",
  propriétaire: "Propriétaire",
};

function asRaw(value: unknown): Raw {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Raw)
    : {};
}

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function idText(value: unknown): string | null {
  return typeof value === "string" && value ? value : null;
}

function numberValue(value: unknown): number | null {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function intValue(value: unknown): number | null {
  const parsed = numberValue(value);
  return parsed === null ? null : Math.trunc(parsed);
}

function labelFor(labels: Record<string, string>, code: string): string {
  return labels[code] ?? code;
}

function nameFor(
  id: string | null,
  names: Map<string, string>,
  fallback: string | null,
): string | null {
  if (!id) return null;
  return names.get(id) ?? fallback;
}

export function mapProperty(
  raw: unknown,
  names: Map<string, string> = new Map(),
): PropertyDto {
  const data = asRaw(raw);
  const propertyType = text(data.property_type);
  const transactionType = text(data.transaction_type);
  const status = text(data.status);
  const agentId = idText(data.agent_id);

  return {
    id: text(data.id),
    reference: text(data.reference),
    propertyType,
    propertyTypeLabel: labelFor(PROPERTY_TYPE_LABELS, propertyType),
    transactionType,
    transactionLabel: labelFor(TRANSACTION_LABELS, transactionType),
    price: numberValue(data.price) ?? 0,
    address: text(data.address),
    city: text(data.city),
    zone: text(data.zone),
    surface: numberValue(data.surface),
    rooms: intValue(data.rooms),
    bedrooms: intValue(data.bedrooms),
    status,
    statusLabel: labelFor(PROPERTY_STATUS_LABELS, status),
    agentId,
    agentName: nameFor(agentId, names, "Agent"),
    photoCount: intValue(data.photo_count) ?? 0,
    createdAt: text(data.created_at),
    updatedAt: text(data.updated_at),
  };
}

export function mapClient(
  raw: unknown,
  names: Map<string, string> = new Map(),
): ClientDto {
  const data = asRaw(raw);
  const clientType = text(data.client_type);
  const createdById = text(data.created_by_id);

  return {
    id: text(data.id),
    name: text(data.name),
    email: text(data.email),
    phone: text(data.phone),
    clientType,
    clientTypeLabel: labelFor(CLIENT_TYPE_LABELS, clientType),
    commercialStatus: text(data.commercial_status),
    followUpStatus: text(data.follow_up_status),
    notes: text(data.notes),
    createdById,
    createdByName: nameFor(createdById, names, "Agent") ?? "Agent",
    createdAt: text(data.created_at),
    updatedAt: text(data.updated_at),
  };
}

export function mapSearchProfile(raw: unknown): SearchProfileDto {
  const data = asRaw(raw);
  const propertyType = text(data.property_type);
  const transactionType = text(data.transaction_type);

  return {
    id: text(data.id),
    clientId: text(data.client),
    clientName: text(data.client_name),
    transactionType,
    transactionLabel: labelFor(TRANSACTION_LABELS, transactionType),
    propertyType,
    propertyTypeLabel: labelFor(PROPERTY_TYPE_LABELS, propertyType),
    city: text(data.city),
    budget: numberValue(data.budget) ?? 0,
    surfaceMin: numberValue(data.surface_min),
    roomsMin: intValue(data.rooms_min),
    notes: text(data.notes),
    createdAt: text(data.created_at),
    updatedAt: text(data.updated_at),
  };
}

export function mapVisit(
  raw: unknown,
  names: Map<string, string> = new Map(),
): VisitDto {
  const data = asRaw(raw);
  const createdById = text(data.created_by_id);

  return {
    id: text(data.id),
    clientId: text(data.client),
    clientName: text(data.client_name),
    propertyId: idText(data.property),
    propertyReference: idText(data.property_reference),
    createdById,
    createdByName: nameFor(createdById, names, "Agent") ?? "Agent",
    scheduledDate: text(data.scheduled_date),
    scheduledTime: text(data.scheduled_time),
    durationMinutes: intValue(data.duration_minutes) ?? 0,
    visitType: text(data.visit_type),
    status: text(data.status),
    notes: text(data.notes),
    createdAt: text(data.created_at),
    updatedAt: text(data.updated_at),
  };
}
