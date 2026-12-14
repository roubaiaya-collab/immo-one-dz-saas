import assert from "node:assert/strict";
import { test } from "node:test";

import {
  FORBIDDEN_MESSAGE,
  INVALID_DATA_MESSAGE,
  NOT_FOUND_MESSAGE,
  SERVICE_UNAVAILABLE_MESSAGE,
  SESSION_EXPIRED_MESSAGE,
  errorResponse,
  mapUpstreamError,
} from "@/lib/server/bff-errors";

test("le format d'erreur BFF est toujours { error, fields }", async () => {
  const response = errorResponse(403, FORBIDDEN_MESSAGE);
  assert.equal(response.status, 403);
  assert.deepEqual(await response.json(), {
    error: FORBIDDEN_MESSAGE,
    fields: {},
  });
});

test("les erreurs de validation DRF conservent les champs", () => {
  const mapped = mapUpstreamError(400, {
    price: ["Le prix doit être supérieur à 0."],
    reference: ["Cette référence existe déjà dans votre agence."],
  });

  assert.equal(mapped.status, 400);
  assert.equal(mapped.body.error, INVALID_DATA_MESSAGE);
  assert.deepEqual(mapped.body.fields, {
    price: ["Le prix doit être supérieur à 0."],
    reference: ["Cette référence existe déjà dans votre agence."],
  });
});

test("un detail DRF devient le message principal", () => {
  const mapped = mapUpstreamError(400, {
    detail: "Un agent ne peut modifier que le statut de suivi et les notes du client.",
  });

  assert.equal(mapped.status, 400);
  assert.equal(
    mapped.body.error,
    "Un agent ne peut modifier que le statut de suivi et les notes du client.",
  );
  assert.deepEqual(mapped.body.fields, {});
});

test("non_field_errors est conservé dans fields", () => {
  const mapped = mapUpstreamError(400, {
    non_field_errors: ["Transition de statut impossible."],
  });

  assert.deepEqual(mapped.body.fields, {
    non_field_errors: ["Transition de statut impossible."],
  });
});

test("401, 403 et 404 renvoient des messages français stables", () => {
  assert.equal(mapUpstreamError(401, {}).body.error, SESSION_EXPIRED_MESSAGE);
  assert.equal(mapUpstreamError(403, {}).body.error, FORBIDDEN_MESSAGE);
  assert.equal(mapUpstreamError(404, {}).body.error, NOT_FOUND_MESSAGE);
});

test("les erreurs inattendues deviennent un 503 générique", () => {
  const mapped = mapUpstreamError(500, {
    detail: "Trace interne à ne pas exposer",
  });

  assert.equal(mapped.status, 503);
  assert.equal(mapped.body.error, SERVICE_UNAVAILABLE_MESSAGE);
  assert.deepEqual(mapped.body.fields, {});
});
