import {
  createPayment,
  fetchPayments,
  fetchPlans,
  fetchSubscription,
  simulatePayment,
} from "@/lib/auth/identity";
import {
  clearSessionCookie,
  getSession,
  saveRefreshedSession,
} from "@/lib/auth/session.server";

import type { SubscriptionDependencies } from "./subscription";
import { refreshSession } from "./token-refresh";

/** Dépendances réelles des routes d'abonnement de l'agence. */
export const subscriptionServerDeps: SubscriptionDependencies = {
  getSession,
  refresh: refreshSession,
  saveSession: saveRefreshedSession,
  clearSession: clearSessionCookie,
  fetchSubscription: (accessToken) => fetchSubscription(accessToken),
  fetchPlans: (accessToken) => fetchPlans(accessToken),
  fetchPayments: (accessToken) => fetchPayments(accessToken),
  createPayment: (accessToken, planCode) =>
    createPayment(accessToken, planCode),
  simulatePayment: (accessToken, id, result) =>
    simulatePayment(accessToken, id, result),
  now: () => Date.now(),
};
