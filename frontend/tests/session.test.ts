import assert from "node:assert/strict";
import { test } from "node:test";

import {
  buildRefreshedSession,
  signSession,
  verifySession,
  type SessionPayload,
} from "@/lib/auth/session";

const SECRET = "test-session-secret-at-least-32-characters-long";

function makeSession(overrides: Partial<SessionPayload> = {}): SessionPayload {
  return {
    v: 1,
    user: {
      id: "11111111-1111-4111-8111-111111111111",
      username: "manager",
      email: "manager@example.com",
      displayName: "Manager One",
      role: "manager",
      agency: {
        id: "22222222-2222-4222-8222-222222222222",
        name: "Agence Alger",
      },
    },
    accessToken: "access-token",
    refreshToken: "refresh-token",
    accessExpiresAt: Date.now() + 10 * 60 * 1000,
    expiresAt: Date.now() + 24 * 60 * 60 * 1000,
    ...overrides,
  };
}

test("signSession/verifySession conservent le payload Batch 1", async () => {
  const payload = makeSession();
  const token = await signSession(payload, SECRET);
  const verified = await verifySession(token, SECRET);

  assert.deepEqual(verified, payload);
});

test("une signature altérée est rejetée", async () => {
  const token = await signSession(makeSession(), SECRET);
  const tampered = `${token.slice(0, -1)}${token.endsWith("A") ? "B" : "A"}`;

  assert.equal(await verifySession(tampered, SECRET), null);
});

test("une session expirée est rejetée", async () => {
  const token = await signSession(
    makeSession({ expiresAt: Date.now() - 1 }),
    SECRET,
  );

  assert.equal(await verifySession(token, SECRET), null);
});

test("buildRefreshedSession ne modifie que le jeton et son expiration", () => {
  const session = makeSession();
  const refreshed = buildRefreshedSession(
    session,
    "new-access-token",
    session.accessExpiresAt + 60_000,
  );

  assert.equal(refreshed.accessToken, "new-access-token");
  assert.equal(
    refreshed.accessExpiresAt,
    session.accessExpiresAt + 60_000,
  );
  assert.equal(refreshed.v, session.v);
  assert.deepEqual(refreshed.user, session.user);
  assert.equal(refreshed.refreshToken, session.refreshToken);
  assert.equal(refreshed.expiresAt, session.expiresAt);
  assert.equal(session.accessToken, "access-token");
});
