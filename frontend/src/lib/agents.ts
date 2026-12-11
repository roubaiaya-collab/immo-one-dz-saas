 import {
  MOCK_ACTIVITY,
  MOCK_OVERVIEW,
  emptyActivity,
} from "@/app/manager/agents/mock";

import type {
  AgentActivity,
  AgentsOverview,
  FollowUp,
} from "@/app/manager/agents/types";

// MODE TEST
// true = Mock Data
// false = API Backend

const USE_MOCK = true;

const API_URL = process.env.NEXT_PUBLIC_API_URL;

const STORAGE_KEY = "immo_one_agents_followups";

function getStoredFollowUps(): FollowUp[] {
  if (typeof window === "undefined") {
    return MOCK_OVERVIEW.followUps;
  }

  try {
    const stored = localStorage.getItem(STORAGE_KEY);

    if (!stored) {
      return MOCK_OVERVIEW.followUps;
    }

    return JSON.parse(stored) as FollowUp[];
  } catch {
    return MOCK_OVERVIEW.followUps;
  }
}

function saveFollowUps(data: FollowUp[]) {
  if (typeof window !== "undefined") {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }
}

async function request<T>(
  path: string,
  options?: RequestInit
): Promise<T> {
  if (!API_URL) {
    throw new Error("API URL non configurée.");
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...options?.headers,
    },
    cache: "no-store",
  });

  if (response.status === 403) {
    throw new Error(
      "Accès refusé. Vous devez être administrateur."
    );
  }

  if (!response.ok) {
    throw new Error(`Erreur API : ${response.status}`);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

export async function getAgentsOverview(): Promise<AgentsOverview> {
  if (USE_MOCK) {
    const followUps = getStoredFollowUps();

    return {
      ...MOCK_OVERVIEW,

      stats: {
        ...MOCK_OVERVIEW.stats,
      },

      agents: MOCK_OVERVIEW.agents.map((agent) => ({
        ...agent,
        conversion:
          agent.visites > 0
            ? Number(
                (
                  (agent.transactions / agent.visites) *
                  100
                ).toFixed(1)
              )
            : 0,
      })),

      followUps: followUps.map((item: FollowUp) => ({
        ...item,
      })),
    };
  }

  return request<AgentsOverview>(
    "/manager/agents/overview"
  );
}

export async function getAgentActivity(
  id: string,
  name: string
): Promise<AgentActivity> {
  if (USE_MOCK) {
    return MOCK_ACTIVITY[id] ?? emptyActivity(id, name);
  }

  return request<AgentActivity>(
    `/manager/agents/${id}/activity`
  );
}

export async function completeFollowUp(
  id: string
): Promise<void> {
  if (USE_MOCK) {
    const followUps = getStoredFollowUps();

    const updated = followUps.map((item: FollowUp) =>
      item.id === id
        ? { ...item, status: "completed" as const }
        : item
    );

    saveFollowUps(updated);
    return;
  }

  await request(
    `/manager/agents/follow-ups/${id}/complete`,
    {
      method: "PATCH",
    }
  );
}                                                