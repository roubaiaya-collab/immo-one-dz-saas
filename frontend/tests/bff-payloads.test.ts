import assert from "node:assert/strict";
import { test } from "node:test";

import { BffValidationError } from "@/lib/server/bff-errors";
import {
  sanitizeClientPayload,
  sanitizePropertyPayload,
  sanitizeSearchProfilePayload,
  sanitizeVisitPayload,
} from "@/lib/server/bff-payloads";

const FORBIDDEN = {
  id: "forged-id",
  agency_id: "forged-agency",
  created_by_id: "forged-creator",
  agent_id: "forged-agent",
  owner_id: "forged-owner",
  created_at: "2026-01-01",
  updated_at: "2026-01-01",
};

test("le payload Property ne conserve jamais les champs d'appartenance", () => {
  const result = sanitizePropertyPayload({
    ...FORBIDDEN,
    reference: "BI-1",
    property_type: "villa",
    transaction_type: "sale",
    price: 1000,
    address: "Rue 1",
    city: "Alger",
    zone: "Hydra",
    surface: 100,
    rooms: 4,
    bedrooms: 3,
    status: "available",
    unknown_field: "ignored",
  });

  assert.deepEqual(result, {
    reference: "BI-1",
    property_type: "villa",
    transaction_type: "sale",
    price: 1000,
    address: "Rue 1",
    city: "Alger",
    zone: "Hydra",
    surface: 100,
    rooms: 4,
    bedrooms: 3,
    status: "available",
  });
});

test("le payload Client admin/manager ignore les champs d'appartenance", () => {
  const result = sanitizeClientPayload(
    {
      ...FORBIDDEN,
      name: "Sarah",
      email: "sarah@example.com",
      phone: "0550",
      client_type: "acheteur",
      commercial_status: "En attente",
      follow_up_status: "Nouveau",
      notes: "Note",
      unknown_field: "ignored",
    },
    "manager",
  );

  assert.deepEqual(result, {
    name: "Sarah",
    email: "sarah@example.com",
    phone: "0550",
    client_type: "acheteur",
    commercial_status: "En attente",
    follow_up_status: "Nouveau",
    notes: "Note",
  });
});

test("un agent ne peut modifier que le statut de suivi et les notes", () => {
  const allowed = sanitizeClientPayload(
    {
      follow_up_status: "À relancer",
      notes: "Rappeler demain",
    },
    "agent",
  );

  assert.deepEqual(allowed, {
    follow_up_status: "À relancer",
    notes: "Rappeler demain",
  });

  assert.throws(
    () =>
      sanitizeClientPayload(
        {
          follow_up_status: "À relancer",
          commercial_status: "Satisfait",
          name: "Autre nom",
        },
        "agent",
      ),
    (error: unknown) => {
      assert.ok(error instanceof BffValidationError);
      assert.equal(error.status, 400);
      assert.deepEqual(Object.keys(error.fields).sort(), [
        "commercial_status",
        "name",
      ]);
      return true;
    },
  );
});

test("le payload SearchProfile ignore les champs d'appartenance", () => {
  const result = sanitizeSearchProfilePayload({
    ...FORBIDDEN,
    client: "client-uuid",
    transaction_type: "rent",
    property_type: "apartment",
    city: "Oran",
    budget: 50000,
    surface_min: 40,
    rooms_min: 2,
    notes: "Proche centre",
  });

  assert.deepEqual(result, {
    client: "client-uuid",
    transaction_type: "rent",
    property_type: "apartment",
    city: "Oran",
    budget: 50000,
    surface_min: 40,
    rooms_min: 2,
    notes: "Proche centre",
  });
});

test("le payload Visit ignore les champs d'appartenance", () => {
  const result = sanitizeVisitPayload({
    ...FORBIDDEN,
    client: "client-uuid",
    property: "property-uuid",
    scheduled_date: "2026-12-20",
    scheduled_time: "10:30",
    duration_minutes: 60,
    visit_type: "Visite",
    status: "À confirmer",
    notes: "Prévoir les clés",
  });

  assert.deepEqual(result, {
    client: "client-uuid",
    property: "property-uuid",
    scheduled_date: "2026-12-20",
    scheduled_time: "10:30",
    duration_minutes: 60,
    visit_type: "Visite",
    status: "À confirmer",
    notes: "Prévoir les clés",
  });
});
