import type { SubscriptionData } from "./types";

export const MOCK_SUBSCRIPTION: SubscriptionData = {
  plans: [
    {
      id: "starter",
      name: "Starter",
      features: [
        "5 agents",
        "500 biens",
        "Rapprochement IA de base",
        "Statistiques de base",
        "Pas d’accès à l’API",
      ],
    },
    {
      id: "pro",
      name: "Pro",
      features: [
        "20 agents",
        "5 000 biens",
        "Rapprochement IA avancé",
        "Statistiques avancées",
        "API selon les conditions",
      ],
    },
    {
      id: "enterprise",
      name: "Enterprise",
      features: [
        "Agents illimités",
        "Biens illimités",
        "Rapprochement IA avancé",
        "Statistiques avancées",
        "API incluse selon le forfait",
      ],
    },
  ],

  currentPlanId: "starter",

  usage: {
    agents: {
      used: 0,
      max: 5,
      percent: 32,
    },
    biens: {
      used: 0,
      max: 500,
      percent: 32,
    },
  },

  invoices: [
    {
      id: 1,
      date: "[j/mm/aaaa]",
      description: "[Forfait]",
      amount: "[00 DA]",
      status: "[Payé]",
    },
    {
      id: 2,
      date: "[j/mm/aaaa]",
      description: "[Forfait]",
      amount: "[00 DA]",
      status: "[Payé]",
    },
  ],
};

export let MOCK_PLAN_REQUESTS: string[] = [];

export function addMockPlanRequest(planName: string): string[] {
  MOCK_PLAN_REQUESTS = [...MOCK_PLAN_REQUESTS, planName];

  return MOCK_PLAN_REQUESTS;
}