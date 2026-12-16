import {
  clearSessionCookie,
  getSession,
  saveRefreshedSession,
} from "@/lib/auth/session.server";

import type { MatchingDependencies } from "./matching";
import { matchingRequest } from "./matching-service";
import { refreshSession } from "./token-refresh";

/** Dépendances réelles des routes Matching (session et client HTTP serveur). */
export const matchingServerDeps: MatchingDependencies = {
  getSession,
  refresh: refreshSession,
  saveSession: saveRefreshedSession,
  clearSession: clearSessionCookie,
  callMatching: matchingRequest,
  now: () => Date.now(),
};
