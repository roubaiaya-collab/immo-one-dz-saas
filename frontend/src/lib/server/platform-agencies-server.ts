import {
  fetchAgencies,
  fetchAgencySubscription,
  setAgencyStatus,
} from "@/lib/auth/identity";
import {
  clearSessionCookie,
  getSession,
  saveRefreshedSession,
} from "@/lib/auth/session.server";

import type {
  PlatformAgenciesDependencies,
  PlatformAgencySubscriptionDependencies,
} from "./platform-agencies";
import { refreshSession } from "./token-refresh";

/** Dépendances réelles des route handlers de la plateforme. */
export const platformAgenciesServerDeps: PlatformAgenciesDependencies = {
  getSession,
  refresh: refreshSession,
  saveSession: saveRefreshedSession,
  clearSession: clearSessionCookie,
  listAgencies: (accessToken, status) => fetchAgencies(accessToken, status),
  setAgencyStatus: (accessToken, id, action) =>
    setAgencyStatus(accessToken, id, action),
  now: () => Date.now(),
};

/** Dépendances de la fiche abonnement consultée par le super administrateur. */
export const platformAgencySubscriptionServerDeps: PlatformAgencySubscriptionDependencies =
  {
    getSession,
    refresh: refreshSession,
    saveSession: saveRefreshedSession,
    clearSession: clearSessionCookie,
    getSubscription: (accessToken, id) =>
      fetchAgencySubscription(accessToken, id),
    now: () => Date.now(),
  };
