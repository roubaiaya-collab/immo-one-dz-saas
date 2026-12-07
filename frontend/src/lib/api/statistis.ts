import {
  getMockStatistics,
} from "@/app/manager/statistics/mock";

import type {
  Period,
  StatisticsData,
} from "@/app/manager/statistics/types";

// MODE TEST
// true = Mock Data
// false = API Backend

const USE_MOCK = true;

const API_URL = process.env.NEXT_PUBLIC_API_URL;

async function request<T>(
  path: string
): Promise<T> {
  if (!API_URL) {
    throw new Error("API URL non configurée.");
  }

  const response = await fetch(`${API_URL}${path}`, {
    credentials: "include",
    cache: "no-store",
  });

  if (response.status === 403) {
    throw new Error(
      "Accès refusé. Vérifiez vos permissions Manager."
    );
  }

  if (!response.ok) {
    throw new Error(`Erreur API : ${response.status}`);
  }

  return response.json() as Promise<T>;
}

export async function getStatisticsData(
  period: Period
): Promise<StatisticsData> {
  if (USE_MOCK) {
    return getMockStatistics(period);
  }

  return request<StatisticsData>(
    `/manager/statistics?period=${period}`
  );
}