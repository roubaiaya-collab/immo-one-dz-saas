import { isUserRole, type UserRole } from "./roles";

export const SESSION_COOKIE = "immo_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 24; // 24 h, aligné sur le refresh token.

export interface SessionUser {
  id: string;
  username: string;
  email: string;
  displayName: string;
  role: UserRole;
  agency: { id: string; name: string } | null;
}

export interface SessionPayload {
  v: 1;
  user: SessionUser;
  accessToken: string;
  refreshToken: string;
  /** Expiration du jeton d'accès (epoch ms). */
  accessExpiresAt: number;
  /** Expiration de la session signée (epoch ms). */
  expiresAt: number;
}

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function base64UrlDecode(value: string): Uint8Array {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized.padEnd(
    normalized.length + ((4 - (normalized.length % 4)) % 4),
    "=",
  );
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

/** Comparaison à durée constante pour éviter les fuites par timing. */
function timingSafeEqual(left: string, right: string): boolean {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return difference === 0;
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
}

/**
 * Secret de signature de session. Il ne quitte jamais le serveur Next.js.
 * Une valeur trop courte est refusée pour éviter une signature devinable.
 */
export function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error(
      "SESSION_SECRET est absent ou trop court (32 caractères minimum). " +
        "Copiez frontend/.env.example vers frontend/.env.local.",
    );
  }
  return secret;
}

export async function signSession(
  payload: SessionPayload,
  secret: string,
): Promise<string> {
  const body = base64UrlEncode(encoder.encode(JSON.stringify(payload)));
  const signature = await crypto.subtle.sign(
    "HMAC",
    await importHmacKey(secret),
    encoder.encode(body),
  );
  return `${body}.${base64UrlEncode(new Uint8Array(signature))}`;
}

/**
 * Vérifie la signature, la version et l'expiration. Toute anomalie renvoie
 * null : la session est alors considérée comme absente.
 */
export async function verifySession(
  token: string,
  secret: string,
): Promise<SessionPayload | null> {
  const separator = token.lastIndexOf(".");
  if (separator <= 0) return null;

  const body = token.slice(0, separator);
  const signature = token.slice(separator + 1);

  const expected = await crypto.subtle.sign(
    "HMAC",
    await importHmacKey(secret),
    encoder.encode(body),
  );
  if (!timingSafeEqual(base64UrlEncode(new Uint8Array(expected)), signature)) {
    return null;
  }

  try {
    const payload = JSON.parse(
      decoder.decode(base64UrlDecode(body)),
    ) as Partial<SessionPayload>;

    if (payload.v !== 1) return null;
    if (!payload.user || !isUserRole(payload.user.role)) return null;
    if (typeof payload.expiresAt !== "number") return null;
    if (payload.expiresAt <= Date.now()) return null;
    if (typeof payload.accessToken !== "string") return null;
    if (typeof payload.refreshToken !== "string") return null;
    if (typeof payload.accessExpiresAt !== "number") return null;

    return payload as SessionPayload;
  } catch {
    return null;
  }
}

/**
 * Construit une session rafraîchie sans modifier le reste du payload signé.
 * Seuls le jeton d'accès et sa date d'expiration changent.
 */
export function buildRefreshedSession(
  session: SessionPayload,
  accessToken: string,
  accessExpiresAt: number,
): SessionPayload {
  return {
    ...session,
    accessToken,
    accessExpiresAt,
  };
}

export function sessionCookieOptions() {
  // Secure par défaut en production. La démonstration locale en HTTP avec
  // `next start` peut mettre SESSION_COOKIE_SECURE=false ; ne jamais faire
  // cela sur un déploiement réel.
  const override = process.env.SESSION_COOKIE_SECURE;
  const secure =
    override === "true"
      ? true
      : override === "false"
        ? false
        : process.env.NODE_ENV === "production";

  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure,
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  };
}
