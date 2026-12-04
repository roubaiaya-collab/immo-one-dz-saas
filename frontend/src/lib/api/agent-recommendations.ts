import { MOCK_AGENT_RECOMMENDATIONS } from "@/app/agent/recommendations/mock";

import type {
  AgentRecommendation,
  AgentRecommendationsData,
} from "@/app/agent/recommendations/types";

const USE_MOCK = true;

const STORAGE_KEY = "immo_one_agent_recommendations";

function getSavedRecommendations(): AgentRecommendation[] {
  if (typeof window === "undefined") {
    return MOCK_AGENT_RECOMMENDATIONS.recommendations;
  }

  const saved = localStorage.getItem(STORAGE_KEY);

  if (!saved) {
    return MOCK_AGENT_RECOMMENDATIONS.recommendations;
  }

  try {
    return JSON.parse(saved) as AgentRecommendation[];
  } catch {
    return MOCK_AGENT_RECOMMENDATIONS.recommendations;
  }
}

function saveRecommendations(data: AgentRecommendation[]) {
  if (typeof window !== "undefined") {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }
}

export async function getAgentRecommendations(): Promise<AgentRecommendationsData> {
  if (USE_MOCK) {
    const recommendations = getSavedRecommendations();

    return {
      total: recommendations.length,
      recommendations,
    };
  }

  throw new Error("API non configurée.");
}

export async function proposeRecommendation(
  id: number
): Promise<void> {
  const recommendations = getSavedRecommendations();

  const updated = recommendations.map((item) =>
    item.id === id
      ? { ...item, status: "Proposée" as const }
      : item
  );

  saveRecommendations(updated);
}

export async function rejectRecommendation(
  id: number
): Promise<void> {
  const recommendations = getSavedRecommendations();

  const updated = recommendations.filter(
    (item) => item.id !== id
  );

  saveRecommendations(updated);
}