import { MOCK_AGENT_DASHBOARD } from "@/app/agent/mock";

import type { AgentDashboardData } from "@/app/agent/types";

const USE_MOCK = true;
const API_URL = process.env.NEXT_PUBLIC_API_URL;

async function request<T>(path: string): Promise<T> {
  if (!API_URL) {
    throw new Error("API URL non configurée.");
  }

  const response = await fetch(`${API_URL}${path}`, {
    credentials: "include",
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`Erreur API : ${response.status}`);
  }

  return response.json() as Promise<T>;
}

export async function getAgentDashboard(): Promise<AgentDashboardData> {
  if (USE_MOCK) {
    return MOCK_AGENT_DASHBOARD;
  }

  return request<AgentDashboardData>("/agent/dashboard");
}