import {
  IdentityError,
  accessTokenExpiry,
  refreshWithIdentity,
} from "@/lib/auth/identity";
import {
  buildRefreshedSession,
  type SessionPayload,
} from "@/lib/auth/session";

export const DEFAULT_REFRESH_SKEW_MS = 60_000;

export type RefreshResult =
  | {
      kind: "refreshed";
      session: SessionPayload;
      accessToken: string;
    }
  | { kind: "invalid" }
  | { kind: "unavailable" };

export function getRefreshSkewMs(): number {
  const parsed = Number(process.env.TOKEN_REFRESH_SKEW_MS);
  return Number.isFinite(parsed) && parsed >= 0
    ? parsed
    : DEFAULT_REFRESH_SKEW_MS;
}

export function shouldRefresh(
  accessExpiresAt: number,
  now: number,
  skewMs: number = getRefreshSkewMs(),
): boolean {
  return accessExpiresAt - now <= skewMs;
}

/**
 * Rafraîchit la session. Un refus d'Identity (400/401) invalide la session ;
 * une panne réseau ou un 5xx la rend seulement indisponible.
 */
export async function refreshSession(
  session: SessionPayload,
): Promise<RefreshResult> {
  try {
    const { access } = await refreshWithIdentity(session.refreshToken);
    return {
      kind: "refreshed",
      session: buildRefreshedSession(
        session,
        access,
        accessTokenExpiry(access),
      ),
      accessToken: access,
    };
  } catch (error) {
    if (error instanceof IdentityError && error.status === 401) {
      return { kind: "invalid" };
    }
    return { kind: "unavailable" };
  }
}
