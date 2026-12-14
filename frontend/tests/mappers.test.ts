import assert from "node:assert/strict";
import { test } from "node:test";

import {
  mapClient,
  mapProperty,
  mapSearchProfile,
  mapVisit,
} from "@/lib/api/mappers";

test("Property : décimaux convertis, libellés existants et nom d'agent résolu", () => {
  const mapped = mapProperty(
    {
      id: "prop-1",
      reference: "BI-1042",
      property_type: "apartment",
      transaction_type: "sale",
      price: "28500000.00",
      address: "12 rue Didouche",
      city: "Alger",
      zone: "Hydra",
      surface: "95.50",
      rooms: 3,
      bedrooms: 2,
      status: "negotiating",
      agent_id: "agent-1",
      photo_count: 2,
      created_at: "2026-12-01T10:00:00Z",
      updated_at: "2026-12-01T11:00:00Z",
    },
    new Map([["agent-1", "Karim Sahraoui"]]),
  );

  assert.equal(mapped.price, 28500000);
  assert.equal(mapped.surface, 95.5);
  assert.equal(mapped.propertyTypeLabel, "Appartement");
  assert.equal(mapped.transactionLabel, "Vente");
  assert.equal(mapped.statusLabel, "En négociation");
  assert.equal(mapped.agentName, "Karim Sahraoui");
  assert.equal(mapped.photoCount, 2);
});

test("Property : libellé générique quand l'annuaire échoue", () => {
  const mapped = mapProperty({
    id: "prop-1",
    agent_id: "unknown-agent",
    property_type: "unknown",
    transaction_type: "unknown",
    status: "unknown",
  });

  assert.equal(mapped.agentName, "Agent");
  assert.equal(mapped.propertyTypeLabel, "unknown");
  assert.equal(mapped.transactionLabel, "unknown");
  assert.equal(mapped.statusLabel, "unknown");
  assert.equal(mapped.surface, null);
  assert.equal(mapped.rooms, null);
});

test("Property : agent absent reste null", () => {
  const mapped = mapProperty({ id: "prop-1", agent_id: null });
  assert.equal(mapped.agentId, null);
  assert.equal(mapped.agentName, null);
});

test("Client : type et créateur résolus", () => {
  const mapped = mapClient(
    {
      id: "client-1",
      name: "Sarah Benali",
      email: "sarah@example.com",
      phone: "0550 12 34 56",
      client_type: "propriétaire",
      commercial_status: "En attente",
      follow_up_status: "Nouveau",
      notes: "",
      created_by_id: "agent-1",
      created_at: "2026-12-01T10:00:00Z",
      updated_at: "2026-12-01T10:00:00Z",
    },
    new Map([["agent-1", "Meroua Maali"]]),
  );

  assert.equal(mapped.clientTypeLabel, "Propriétaire");
  assert.equal(mapped.createdByName, "Meroua Maali");
});

test("Client : fallback Agent si le créateur est introuvable", () => {
  const mapped = mapClient({
    id: "client-1",
    created_by_id: "inconnu",
  });
  assert.equal(mapped.createdByName, "Agent");
});

test("SearchProfile : budget numérique et libellés", () => {
  const mapped = mapSearchProfile({
    id: "profile-1",
    client: "client-1",
    client_name: "Sarah Benali",
    transaction_type: "rent",
    property_type: "house",
    city: "Oran",
    budget: "55000.00",
    surface_min: "35.00",
    rooms_min: 1,
    notes: "",
  });

  assert.equal(mapped.budget, 55000);
  assert.equal(mapped.surfaceMin, 35);
  assert.equal(mapped.roomsMin, 1);
  assert.equal(mapped.transactionLabel, "Location");
  assert.equal(mapped.propertyTypeLabel, "Maison");
  assert.equal(mapped.clientName, "Sarah Benali");
});

test("Visit : référence du bien, créateur et champs horaires", () => {
  const mapped = mapVisit(
    {
      id: "visit-1",
      client: "client-1",
      client_name: "Sarah Benali",
      property: "prop-1",
      property_reference: "BI-1042",
      created_by_id: "agent-1",
      scheduled_date: "2026-12-20",
      scheduled_time: "10:30:00",
      duration_minutes: 45,
      visit_type: "Visite",
      status: "À confirmer",
      notes: "",
    },
    new Map([["agent-1", "Salima Benhalim"]]),
  );

  assert.equal(mapped.propertyReference, "BI-1042");
  assert.equal(mapped.createdByName, "Salima Benhalim");
  assert.equal(mapped.durationMinutes, 45);
  assert.equal(mapped.scheduledTime, "10:30:00");
});

test("Visit : bien facultatif", () => {
  const mapped = mapVisit({
    id: "visit-1",
    client: "client-1",
    property: null,
    property_reference: null,
  });

  assert.equal(mapped.propertyId, null);
  assert.equal(mapped.propertyReference, null);
});
