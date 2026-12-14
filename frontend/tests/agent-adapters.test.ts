import assert from "node:assert/strict";
import { test } from "node:test";

import type { Visit, VisitStatus } from "@/app/manager/visits/types";
import {
  allowedVisitStatuses,
  canTransitionVisitStatus,
  toAgentClientUpdatePayload,
  toVisitForm,
  toVisitStatusPayload,
} from "@/lib/api/agent-adapters";
import {
  sanitizeClientPayload,
  sanitizeVisitPayload,
} from "@/lib/server/bff-payloads";

const CLIENT_ID = "33333333-3333-4333-8333-333333333333";
const PROPERTY_ID = "44444444-4444-4444-8444-444444444444";
const VISIT_ID = "66666666-6666-4666-8666-666666666666";

function visit(overrides: Partial<Visit> = {}): Visit {
  return {
    id: VISIT_ID,
    clientId: CLIENT_ID,
    clientName: "Sarah Benali",
    propertyId: PROPERTY_ID,
    propertyReference: "BI-1042",
    scheduledDate: "2026-12-20",
    scheduledTime: "10:30",
    durationMinutes: 60,
    visitType: "Visite",
    status: "À confirmer",
    notes: "Prévoir les clés",
    ...overrides,
  };
}

test("Agent : le PATCH client ne contient que le suivi et les notes", () => {
  const payload = toAgentClientUpdatePayload("À relancer", "Rappeler");

  assert.deepEqual(payload, {
    follow_up_status: "À relancer",
    notes: "Rappeler",
  });

  assert.deepEqual(sanitizeClientPayload(payload, "agent"), payload);
  assert.equal("name" in payload, false);
  assert.equal("email" in payload, false);
  assert.equal("phone" in payload, false);
  assert.equal("client_type" in payload, false);
  assert.equal("commercial_status" in payload, false);
  assert.equal("id" in payload, false);
  assert.equal("agency_id" in payload, false);
});

test("Agent : le statut de visite est envoyé seul", () => {
  const payload = toVisitStatusPayload("Confirmée");

  assert.deepEqual(payload, { status: "Confirmée" });
  assert.deepEqual(sanitizeVisitPayload(payload), payload);
  assert.equal("client" in payload, false);
  assert.equal("property" in payload, false);
  assert.equal("agency_id" in payload, false);
});

test("Agent : les transitions de visite reproduisent le backend", () => {
  assert.deepEqual(allowedVisitStatuses("À confirmer"), [
    "À confirmer",
    "Confirmée",
    "Annulée",
  ]);
  assert.deepEqual(allowedVisitStatuses("Confirmée"), [
    "Confirmée",
    "Terminée",
    "Annulée",
  ]);
  assert.deepEqual(allowedVisitStatuses("Terminée"), ["Terminée"]);
  assert.deepEqual(allowedVisitStatuses("Annulée"), ["Annulée"]);

  assert.equal(canTransitionVisitStatus("À confirmer", "Confirmée"), true);
  assert.equal(canTransitionVisitStatus("À confirmer", "Terminée"), false);
  assert.equal(canTransitionVisitStatus("Confirmée", "Terminée"), true);
  assert.equal(canTransitionVisitStatus("Terminée", "Annulée"), false);
  assert.equal(canTransitionVisitStatus("Annulée", "Confirmée"), false);
});

test("Agent : l'édition conserve les UUID client et bien", () => {
  const form = toVisitForm(visit());

  assert.deepEqual(form, {
    clientId: CLIENT_ID,
    propertyId: PROPERTY_ID,
    scheduledDate: "2026-12-20",
    scheduledTime: "10:30",
    durationMinutes: "60",
    visitType: "Visite",
    status: "À confirmer",
    notes: "Prévoir les clés",
  });
});

test("Agent : un bien non associé devient une valeur vide", () => {
  const form = toVisitForm(
    visit({ propertyId: null, propertyReference: null }),
  );

  assert.equal(form.propertyId, "");
});

test("Agent : toutes les paires de statuts sont vérifiées", () => {
  const statuses: VisitStatus[] = [
    "À confirmer",
    "Confirmée",
    "Terminée",
    "Annulée",
  ];

  const backendTransitions: Record<VisitStatus, VisitStatus[]> = {
    "À confirmer": ["Confirmée", "Annulée"],
    Confirmée: ["Terminée", "Annulée"],
    Terminée: [],
    Annulée: [],
  };

  for (const current of statuses) {
    for (const next of statuses) {
      const expected =
        current === next || backendTransitions[current].includes(next);

      assert.equal(
        canTransitionVisitStatus(current, next),
        expected,
        `${current} → ${next}`,
      );
    }
  }
});
