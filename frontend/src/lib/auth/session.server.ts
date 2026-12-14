import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { homeForRole, type UserRole } from "./roles";
import {
  SESSION_COOKIE,
  SESSION_TTL_SECONDS,
  getSessionSecret,
  sessionCookieOptions,
  signSession,
  verifySession,
  type SessionPayload,
  type SessionUser,
} from "./session";
import { accessTokenExpiry, type IdentityTokens } from "./identity";

/**
 * Lit et vérifie la session côté serveur (Server Component, route handler).
 * Toute erreur de configuration ou de signature est traitée comme non connecté.
 */
export async function getSession(): Promise<SessionPayload | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  try {
    return await verifySession(token, getSessionSecret());
  } catch {
    return null;
  }
}

export async function setSessionCookie(
  user: SessionUser,
  tokens: IdentityTokens,
): Promise<void> {
  const now = Date.now();
  const payload: SessionPayload = {
    v: 1,
    user,
    accessToken: tokens.access,
    refreshToken: tokens.refresh,
    accessExpiresAt: accessTokenExpiry(tokens.access),
    expiresAt: now + SESSION_TTL_SECONDS * 1000,
  };

  const token = await signSession(payload, getSessionSecret());
  const store = await cookies();
  store.set(SESSION_COOKIE, token, sessionCookieOptions());
}

export async function saveRefreshedSession(
  session: SessionPayload,
): Promise<void> {
  const token = await signSession(session, getSessionSecret());
  const store = await cookies();
  store.set(SESSION_COOKIE, token, sessionCookieOptions());
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE, "", {
    ...sessionCookieOptions(),
    maxAge: 0,
  });
}

/**
 * Garde-fou de secours dans les layouts serveur. Le middleware applique la
 * même règle en amont ; Django reste la seule autorité côté données.
 */
export async function requireRole(
  allowed: readonly UserRole[],
): Promise<SessionPayload> {
  const session = await getSession();

  if (!session) {
    redirect("/login");
  }
  if (!allowed.includes(session.user.role)) {
    redirect(homeForRole(session.user.role));
  }

  return session;
}
