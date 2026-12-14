import assert from "node:assert/strict";
import { test } from "node:test";

import type { SessionPayload } from "@/lib/auth/session";
import {
  refreshSession,
  shouldRefresh,
} from "@/lib/server/token-refresh";

function fakeJwt(exp: number): string {
  const encode = (value: object) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  return `${encode({ alg: "HS256" })}.${encode({ exp })}.signature`;
}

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
    accessToken: "old-access",
    refreshToken: "refresh-token",
    accessExpiresAt: Date.now() + 10 * 60 * 1000,
    expiresAt: Date.now() + 24 * 60 * 60 * 1000,
    ...overrides,
  };
}

function withFetch(
  t: { after: (fn: () => void) => void },
  handler: () => Promise<Response>,
): void {
  const original = globalThis.fetch;
  globalThis.fetch = handler as typeof fetch;
  t.after(() => {
    globalThis.fetch = original;
  });
}

test("shouldRefresh déclenche dans la marge et pas avant", () => {
  const now = 1_000_000;
  assert.equal(shouldRefresh(now + 30_000, now, 60_000), true);
  assert.equal(shouldRefresh(now + 60_000, now, 60_000), true);
  assert.equal(shouldRefresh(now + 60_001, now, 60_000), false);
  assert.equal(shouldRefresh(now - 1, now, 60_000), true);
});

test("refreshSession ne change que le jeton d'accès et son expiration", async (t) => {
  const session = makeSession();
  const newAccess = fakeJwt(Math.floor(Date.now() / 1000) + 900);

  withFetch(t, async () =>
    new Response(JSON.stringify({ access: newAccess }), {
      status: 200,
      headers: { "content-type": "application/json" },
    }),
  );

  const result = await refreshSession(session);
  assert.equal(result.kind, "refreshed");
  if (result.kind !== "refreshed") return;

  assert.equal(result.accessToken, newAccess);
  assert.equal(result.session.accessToken, newAccess);
  assert.notEqual(result.session.accessExpiresAt, session.accessExpiresAt);
  assert.equal(result.session.refreshToken, session.refreshToken);
  assert.equal(result.session.expiresAt, session.expiresAt);
  assert.deepEqual(result.session.user, session.user);
});

test("un 401 Identity invalide la session", async (t) => {
  withFetch(t, async () => new Response("{}", { status: 401 }));

  const result = await refreshSession(makeSession());
  assert.deepEqual(result, { kind: "invalid" });
});

test("une panne Identity rend le rafraîchissement indisponible", async (t) => {
  withFetch(t, async () => {
    throw new Error("network down");
  });

  const result = await refreshSession(makeSession());
  assert.deepEqual(result, { kind: "unavailable" });
});
