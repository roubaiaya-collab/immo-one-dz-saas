import assert from "node:assert/strict";
import { test } from "node:test";

import type {
  ClientForm,
  DemandForm,
} from "@/app/manager/clients/types";
import type { PropertyForm } from "@/app/manager/properties/types";
import type { VisitForm } from "@/app/manager/visits/types";
import {
  toAvailableProperty,
  toClient,
  toClientPayload,
  toPropertiesData,
  toProperty,
  toPropertyPayload,
  toSearchProfile,
  toSearchProfilePayload,
  toVisit,
  toVisitOptions,
  toVisitPayload,
} from "@/lib/api/manager-adapters";
import type {
  ClientDto,
  PropertyDto,
  SearchProfileDto,
  VisitDto,
} from "@/lib/api/mappers";

const PROPERTY_ID = "44444444-4444-4444-8444-444444444444";
const CLIENT_ID = "33333333-3333-4333-8333-333333333333";
const AGENT_ID = "11111111-1111-4111-8111-111111111111";
const VISIT_ID = "66666666-6666-4666-8666-666666666666";

function propertyDto(
  overrides: Partial<PropertyDto> = {},
): PropertyDto {
  return {
    id: PROPERTY_ID,
    reference: "BI-1042",
    propertyType: "apartment",
    propertyTypeLabel: "Appartement",
    transactionType: "sale",
    transactionLabel: "Vente",
    price: 28500000,
    address: "12 rue Didouche",
    city: "Alger",
    zone: "Hydra",
    surface: 95.5,
    rooms: 3,
    bedrooms: 2,
    status: "available",
    statusLabel: "Disponible",
    agentId: AGENT_ID,
    agentName: "Karim Sahraoui",
    photoCount: 2,
    createdAt: "2026-12-01T10:00:00Z",
    updatedAt: "2026-12-01T11:00:00Z",
    ...overrides,
  };
}

function clientDto(overrides: Partial<ClientDto> = {}): ClientDto {
  return {
    id: CLIENT_ID,
    name: "Sarah Benali",
    email: "sarah@example.com",
    phone: "0550 12 34 56",
    clientType: "acheteur",
    clientTypeLabel: "Acheteur",
    commercialStatus: "En négociation",
    followUpStatus: "À relancer",
    notes: "Rappeler demain",
    createdById: AGENT_ID,
    createdByName: "Meroua Maali",
    createdAt: "2026-12-01T10:00:00Z",
    updatedAt: "2026-12-01T11:00:00Z",
    ...overrides,
  };
}

function searchProfileDto(
  overrides: Partial<SearchProfileDto> = {},
): SearchProfileDto {
  return {
    id: "55555555-5555-4555-8555-555555555555",
    clientId: CLIENT_ID,
    clientName: "Sarah Benali",
    transactionType: "rent",
    transactionLabel: "Location",
    propertyType: "house",
    propertyTypeLabel: "Maison",
    city: "Oran",
    budget: 55000,
    surfaceMin: 35,
    roomsMin: 2,
    notes: "",
    createdAt: "2026-12-01T10:00:00Z",
    updatedAt: "2026-12-01T11:00:00Z",
    ...overrides,
  };
}

function visitDto(overrides: Partial<VisitDto> = {}): VisitDto {
  return {
    id: VISIT_ID,
    clientId: CLIENT_ID,
    clientName: "Sarah Benali",
    propertyId: PROPERTY_ID,
    propertyReference: "BI-1042",
    createdById: AGENT_ID,
    createdByName: "Karim Sahraoui",
    scheduledDate: "2026-12-20",
    scheduledTime: "10:30:00",
    durationMinutes: 60,
    visitType: "Visite",
    status: "À confirmer",
    notes: "",
    createdAt: "2026-12-01T10:00:00Z",
    updatedAt: "2026-12-01T11:00:00Z",
    ...overrides,
  };
}

test("Property : l'adaptateur conserve l'UUID et les libellés", () => {
  const property = toProperty(propertyDto());

  assert.equal(property.id, PROPERTY_ID);
  assert.equal(property.reference, "BI-1042");
  assert.equal(property.typeCode, "apartment");
  assert.equal(property.type, "Appartement");
  assert.equal(property.transactionCode, "sale");
  assert.equal(property.transaction, "Vente");
  assert.equal(property.statusCode, "available");
  assert.equal(property.status, "Disponible");
  assert.equal(property.agent, "Karim Sahraoui");
  assert.equal(property.photoCount, 2);
});

test("Property : les champs facultatifs restent nuls", () => {
  const property = toProperty(
    propertyDto({
      surface: null,
      rooms: null,
      bedrooms: null,
      agentId: null,
      agentName: null,
      status: "archived",
    }),
  );

  assert.equal(property.surface, null);
  assert.equal(property.rooms, null);
  assert.equal(property.bedrooms, null);
  assert.equal(property.agent, null);
  assert.equal(property.status, "Archivé");
});

test("Property : les compteurs sont calculés par statut", () => {
  const data = toPropertiesData([
    propertyDto(),
    propertyDto({ id: "p-2", status: "sold" }),
    propertyDto({ id: "p-3", status: "sold" }),
    propertyDto({ id: "p-4", status: "archived" }),
  ]);

  assert.equal(data.properties.length, 4);
  assert.equal(data.counts.Disponible, 1);
  assert.equal(data.counts.Vendu, 2);
  assert.equal(data.counts.Archivé, 1);
  assert.equal(data.counts.Réservé, 0);
});

test("Property : le payload ne contient aucun champ d'appartenance", () => {
  const form: PropertyForm = {
    reference: "  BI-1050  ",
    propertyType: "villa",
    transactionType: "rent",
    price: "62000.50",
    address: "  Rue 1  ",
    city: "  Oran  ",
    zone: "  Es Senia  ",
    surface: "120.5",
    rooms: "4",
    bedrooms: "",
    status: "available",
  };

  const payload = toPropertyPayload(form);

  assert.deepEqual(payload, {
    reference: "BI-1050",
    property_type: "villa",
    transaction_type: "rent",
    price: 62000.5,
    address: "Rue 1",
    city: "Oran",
    zone: "Es Senia",
    surface: 120.5,
    rooms: 4,
    bedrooms: null,
    status: "available",
  });
  assert.equal("id" in payload, false);
  assert.equal("agency_id" in payload, false);
  assert.equal("agent_id" in payload, false);
  assert.equal("owner_id" in payload, false);
});

test("Client : l'adaptateur conserve les vocabulaires approuvés", () => {
  const client = toClient(clientDto());

  assert.equal(client.id, CLIENT_ID);
  assert.equal(client.type, "acheteur");
  assert.equal(client.typeLabel, "Acheteur");
  assert.equal(client.status, "En négociation");
  assert.equal(client.followUpStatus, "À relancer");
  assert.equal(client.agent, "Meroua Maali");
});

test("Client : le payload utilise les noms de champs backend", () => {
  const form: ClientForm = {
    name: " Sarah Benali ",
    email: " sarah@example.com ",
    phone: " 0550 ",
    type: "propriétaire",
    status: "Satisfait",
    followUpStatus: "Converti",
    notes: " Note ",
  };

  assert.deepEqual(toClientPayload(form), {
    name: "Sarah Benali",
    email: "sarah@example.com",
    phone: "0550",
    client_type: "propriétaire",
    commercial_status: "Satisfait",
    follow_up_status: "Converti",
    notes: "Note",
  });
});

test("Profil de recherche : codes, libellés et minimums nuls", () => {
  const profile = toSearchProfile(
    searchProfileDto({ surfaceMin: null, roomsMin: null }),
  );

  assert.equal(profile.id, "55555555-5555-4555-8555-555555555555");
  assert.equal(profile.clientId, CLIENT_ID);
  assert.equal(profile.transactionCode, "rent");
  assert.equal(profile.transaction, "Location");
  assert.equal(profile.propertyType, "house");
  assert.equal(profile.propertyTypeLabel, "Maison");
  assert.equal(profile.surface, 0);
  assert.equal(profile.rooms, 0);
});

test("Profil de recherche : le client est inclus à la création seulement", () => {
  const form: DemandForm = {
    transactionCode: "sale",
    propertyType: "apartment",
    city: " Alger ",
    budget: "32000000",
    surface: "",
    rooms: "",
    notes: "",
  };

  assert.deepEqual(toSearchProfilePayload(form, CLIENT_ID), {
    client: CLIENT_ID,
    transaction_type: "sale",
    property_type: "apartment",
    city: "Alger",
    budget: 32000000,
    surface_min: null,
    rooms_min: null,
    notes: "",
  });

  const update = toSearchProfilePayload(form);
  assert.equal("client" in update, false);
});

test("Visite : l'heure est normalisée et les associations conservées", () => {
  const visit = toVisit(visitDto());

  assert.equal(visit.id, VISIT_ID);
  assert.equal(visit.clientId, CLIENT_ID);
  assert.equal(visit.propertyId, PROPERTY_ID);
  assert.equal(visit.propertyReference, "BI-1042");
  assert.equal(visit.scheduledDate, "2026-12-20");
  assert.equal(visit.scheduledTime, "10:30");
  assert.equal(visit.durationMinutes, 60);
  assert.equal(visit.visitType, "Visite");
  assert.equal(visit.status, "À confirmer");
});

test("Visite : le payload envoie un bien nul et les vocabulaires", () => {
  const form: VisitForm = {
    clientId: CLIENT_ID,
    propertyId: "",
    scheduledDate: "2026-12-21",
    scheduledTime: "14:15",
    durationMinutes: "45",
    visitType: "RDV",
    status: "Confirmée",
    notes: " Apporter les clés ",
  };

  assert.deepEqual(toVisitPayload(form), {
    client: CLIENT_ID,
    property: null,
    scheduled_date: "2026-12-21",
    scheduled_time: "14:15",
    duration_minutes: 45,
    visit_type: "RDV",
    status: "Confirmée",
    notes: "Apporter les clés",
  });
});

test("Bien disponible : les surfaces absentes deviennent zéro", () => {
  const available = toAvailableProperty(
    propertyDto({ surface: null, rooms: null, transactionType: "rent" }),
  );

  assert.equal(available.id, PROPERTY_ID);
  assert.equal(available.ref, "BI-1042");
  assert.equal(available.transactionCode, "rent");
  assert.equal(available.transaction, "Location");
  assert.equal(available.surface, 0);
  assert.equal(available.rooms, 0);
  assert.equal(available.status, "Disponible");
});

test("Options de visite : libellés client et bien", () => {
  const options = toVisitOptions(
    [clientDto()],
    [propertyDto()],
  );

  assert.deepEqual(options, {
    clients: [{ id: CLIENT_ID, label: "Sarah Benali" }],
    properties: [
      { id: PROPERTY_ID, label: "BI-1042 · Appartement" },
    ],
  });
});
