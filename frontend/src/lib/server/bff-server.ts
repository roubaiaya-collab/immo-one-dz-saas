import {
  clearSessionCookie,
  getSession,
  saveRefreshedSession,
} from "@/lib/auth/session.server";

import type { BffDependencies } from "./bff";
import { resolveDisplayNames } from "./identity-directory";
import { propertyRequest } from "./property-service";
import { refreshSession } from "./token-refresh";

/**
 * Dépendances réelles des route handlers. L'orchestrateur BFF les reçoit par
 * injection afin de rester testable sans contexte de requête Next.js.
 */
export const bffServerDeps: BffDependencies = {
  getSession,
  refresh: refreshSession,
  saveSession: saveRefreshedSession,
  clearSession: clearSessionCookie,
  callProperty: propertyRequest,
  resolveNames: resolveDisplayNames,
  now: () => Date.now(),
};
