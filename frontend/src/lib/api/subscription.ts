import {
  MOCK_SUBSCRIPTION,
  addMockPlanRequest,
} from "@/app/admin/subscription/mock";

import type { SubscriptionData } from "@/app/admin/subscription/types";

const USE_MOCK = true;

const API_URL = process.env.NEXT_PUBLIC_API_URL;

async function request<T>(
  path: string,
  options?: RequestInit
): Promise<T> {
  if (!API_URL) {
    throw new Error("API URL non configurée.");
  }

  const response = await fetch(`${API_URL}${path}`, {
    headers: {
      "Content-Type": "application/json",
    },
    ...options,
  });

  if (!response.ok) {
    throw new Error(`Erreur ${response.status}`);
  }

  return response.json() as Promise<T>;
}

export async function getSubscription(): Promise<SubscriptionData> {
  if (USE_MOCK || !API_URL) {
    return MOCK_SUBSCRIPTION;
  }

  return request<SubscriptionData>("/admin/subscription");
}

export async function requestPlan(planId: string): Promise<void> {
  if (USE_MOCK || !API_URL) {
    const plan = MOCK_SUBSCRIPTION.plans.find(
      (item) => item.id === planId
    );

    if (!plan) {
      throw new Error("Forfait introuvable.");
    }

    addMockPlanRequest(plan.name);

    return;
  }

  await request("/admin/subscription/request", {
    method: "POST",
    body: JSON.stringify({ planId }),
  });
}