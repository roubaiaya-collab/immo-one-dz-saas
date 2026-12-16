import assert from "node:assert/strict";
import { test } from "node:test";

import type { Client } from "@/app/manager/clients/types";
import type {
  Visit,
  VisitStatus,
} from "@/app/manager/visits/types";
import { toAgentClientUpdatePayload } from "@/lib/api/agent-adapters";
import {
  buildRelanceForm,
  filterInteractions,
  getFollowUpClients,
  getRelanceTasks,
  isFollowUpDue,
  isOpenVisit,
  nextVisitStatusActions,
} from "@/lib/api/interactions";
import { toVisitPayload } from "@/lib/api/manager-adapters";
import {
  sanitizeClientPayload,
  sanitizeVisitPayload,
} from "@/lib/server/bff-payloads";

const CLIENT_A = "33333333-3333-4333-8333-333333333331";
const CLIENT_B = "33333333-3333-4333-8333-333333333332";
const PROPERTY_ID = "44444444-4444-4444-8444-444444444444";

function client(overrides: Partial<Client> = {}): Client {
  return {
    id: CLIENT_A,
    name: "Sarah Benali",
    email: "sarah@example.com",
    phone: "0550 00 00 00",
    type: "acheteur",
    typeLabel: "Acheteur",
    status: "En attente",
    followUpStatus: "Nouveau",
    notes: "",
    agent: "Karim Sahraoui",
    ...overrides,
  };
}

function visit(overrides: Partial<Visit> = {}): Visit {
  return {
    id: "66666666-6666-4666-8666-666666666661",
    clientId: CLIENT_A,
    clientName: "Sarah Benali",
    propertyId: PROPERTY_ID,
    propertyReference: "BI-1042",
    scheduledDate: "2026-12-20",
    scheduledTime: "10:30",
    durationMinutes: 30,
    visitType: "Relance",
    status: "À confirmer",
    notes: "Rappeler pour confirmer le dossier",
    ...overrides,
  };
}

// --- Tâches de relance ----------------------------------------------------

test("Interactions : seuls les clients « À relancer » sont retenus", () => {
  const clients = [
    client({ id: CLIENT_A, followUpStatus: "À relancer" }),
    client({ id: CLIENT_B, followUpStatus: "En cours" }),
    client({ id: "33333333-3333-4333-8333-333333333333", followUpStatus: "Nouveau" }),
    client({ id: "33333333-3333-4333-8333-333333333334", followUpStatus: "Converti" }),
  ];

  assert.equal(isFollowUpDue(clients[0]), true);
  assert.equal(isFollowUpDue(clients[1]), false);

  const due = getFollowUpClients(clients);
  assert.deepEqual(
    due.map((row) => row.id),
    [CLIENT_A],
  );
});

test("Interactions : les relances planifiées excluent les statuts terminaux", () => {
  const visits = [
    visit({
      id: "a",
      scheduledDate: "2026-12-22",
      scheduledTime: "09:00",
    }),
    visit({
      id: "b",
      scheduledDate: "2026-12-19",
      scheduledTime: "14:00",
      status: "Confirmée",
    }),
    visit({
      id: "c",
      scheduledDate: "2026-12-18",
      status: "Terminée",
    }),
    visit({
      id: "d",
      scheduledDate: "2026-12-17",
      status: "Annulée",
    }),
    visit({
      id: "e",
      visitType: "Visite",
      scheduledDate: "2026-12-16",
    }),
  ];

  const tasks = getRelanceTasks(visits);

  assert.deepEqual(
    tasks.map((row) => row.id),
    ["b", "a"],
  );
  assert.equal(isOpenVisit(visits[0]), true);
  assert.equal(isOpenVisit(visits[2]), false);
});

test("Interactions : les actions de statut reproduisent le backend", () => {
  const expected: Record<VisitStatus, VisitStatus[]> = {
    "À confirmer": ["Confirmée", "Annulée"],
    Confirmée: ["Terminée", "Annulée"],
    Terminée: [],
    Annulée: [],
  };

  for (const status of Object.keys(expected) as VisitStatus[]) {
    assert.deepEqual(
      nextVisitStatusActions(visit({ status })),
      expected[status],
      status,
    );
  }
});

// --- Journal des interactions --------------------------------------------

test("Interactions : le journal est trié du plus récent au plus ancien", () => {
  const rows = filterInteractions([
    visit({ id: "old", scheduledDate: "2026-11-01", scheduledTime: "09:00" }),
    visit({ id: "new", scheduledDate: "2026-12-15", scheduledTime: "09:00" }),
  ]);

  assert.deepEqual(
    rows.map((row) => row.id),
    ["new", "old"],
  );
});

test("Interactions : filtre par type et recherche plein texte", () => {
  const visits = [
    visit({ id: "relance", visitType: "Relance" }),
    visit({
      id: "visite",
      visitType: "Visite",
      clientName: "Amine Cherif",
      propertyReference: null,
      notes: "Visite appartement Hydra",
    }),
    visit({
      id: "reunion",
      visitType: "Réunion",
      clientName: "Nadia Haddad",
      propertyReference: null,
      notes: "",
    }),
  ];

  assert.deepEqual(
    filterInteractions(visits, { visitType: "Visite" }).map((row) => row.id),
    ["visite"],
  );

  assert.deepEqual(
    filterInteractions(visits, { search: "hydra" }).map((row) => row.id),
    ["visite"],
  );

  assert.deepEqual(
    filterInteractions(visits, { search: "BI-1042" }).map((row) => row.id),
    ["relance"],
  );

  assert.deepEqual(
    filterInteractions(visits, { search: "introuvable" }),
    [],
  );
});

// --- Planification d'une relance -----------------------------------------

test("Interactions : le formulaire de relance respecte le contrat Visit", () => {
  const form = buildRelanceForm(CLIENT_A, "2026-12-24", "11:15", "30");

  assert.deepEqual(form, {
    clientId: CLIENT_A,
    propertyId: "",
    scheduledDate: "2026-12-24",
    scheduledTime: "11:15",
    durationMinutes: "30",
    visitType: "Relance",
    status: "À confirmer",
    notes: "",
  });

  const payload = toVisitPayload(form);

  assert.deepEqual(payload, {
    client: CLIENT_A,
    property: null,
    scheduled_date: "2026-12-24",
    scheduled_time: "11:15",
    duration_minutes: 30,
    visit_type: "Relance",
    status: "À confirmer",
    notes: "",
  });
  assert.deepEqual(sanitizeVisitPayload(payload), payload);
  assert.equal("agency_id" in payload, false);
  assert.equal("created_by_id" in payload, false);
});

// --- Mise à jour du suivi client -----------------------------------------

test("Interactions : le suivi client n'envoie que les champs autorisés", () => {
  const payload = toAgentClientUpdatePayload(
    "En cours",
    "Client rappelé le 16/12",
  );

  assert.deepEqual(payload, {
    follow_up_status: "En cours",
    notes: "Client rappelé le 16/12",
  });

  assert.deepEqual(sanitizeClientPayload(payload, "manager"), payload);
  assert.deepEqual(sanitizeClientPayload(payload, "agent"), payload);
  assert.equal("name" in payload, false);
  assert.equal("email" in payload, false);
  assert.equal("phone" in payload, false);
  assert.equal("client_type" in payload, false);
  assert.equal("commercial_status" in payload, false);
  assert.equal("agency_id" in payload, false);
});
