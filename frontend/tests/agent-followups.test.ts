import assert from "node:assert/strict";
import { test } from "node:test";

import type { Visit } from "@/app/manager/visits/types";
import {
  buildRelanceForm,
  getNextRelanceByClient,
} from "@/lib/api/interactions";
import { toVisitPayload } from "@/lib/api/manager-adapters";
import { sanitizeVisitPayload } from "@/lib/server/bff-payloads";

const CLIENT_A = "33333333-3333-4333-8333-333333333331";
const CLIENT_B = "33333333-3333-4333-8333-333333333332";

function visit(overrides: Partial<Visit> = {}): Visit {
  return {
    id: "66666666-6666-4666-8666-666666666661",
    clientId: CLIENT_A,
    clientName: "Sarah Benali",
    propertyId: null,
    propertyReference: null,
    scheduledDate: "2026-12-20",
    scheduledTime: "10:30",
    durationMinutes: 30,
    visitType: "Relance",
    status: "À confirmer",
    notes: "",
    ...overrides,
  };
}

test("Agent : la prochaine relance ouverte est retenue par client", () => {
  const next = getNextRelanceByClient([
    visit({
      id: "late",
      scheduledDate: "2026-12-24",
      scheduledTime: "09:00",
    }),
    visit({
      id: "early",
      scheduledDate: "2026-12-21",
      scheduledTime: "15:00",
      status: "Confirmée",
    }),
    visit({
      id: "closed",
      scheduledDate: "2026-12-18",
      status: "Terminée",
    }),
    visit({
      id: "visit",
      visitType: "Visite",
      scheduledDate: "2026-12-17",
    }),
    visit({
      id: "other-client",
      clientId: CLIENT_B,
      clientName: "Amine Cherif",
      scheduledDate: "2026-12-23",
    }),
  ]);

  assert.equal(next.get(CLIENT_A)?.id, "early");
  assert.equal(next.get(CLIENT_B)?.id, "other-client");
  assert.equal(next.size, 2);
});

test("Agent : planifier une relance produit un payload de visite autorisé", () => {
  const form = buildRelanceForm(CLIENT_A, "2026-12-26", "09:30", "30");
  const payload = toVisitPayload(form);

  assert.equal(payload.visit_type, "Relance");
  assert.equal(payload.status, "À confirmer");
  assert.equal(payload.property, null);

  assert.deepEqual(sanitizeVisitPayload(payload), payload);
  assert.equal("agency_id" in payload, false);
  assert.equal("created_by_id" in payload, false);
});
