import { MOCK_DASHBOARD } from "@/app/manager/mock";
import type { DashboardData } from "@/app/manager/types";

const USE_MOCK = true;

const API_URL = process.env.NEXT_PUBLIC_API_URL;

async function request<T>(path: string): Promise<T> {
  if (!API_URL) {
    throw new Error("API URL non configurée.");
  }

  const response = await fetch(`${API_URL}${path}`, {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
    },
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`Erreur ${response.status}`);
  }

  return response.json() as Promise<T>;
}

export async function getDashboard(): Promise<DashboardData> {
  if (USE_MOCK || !API_URL) {
    return MOCK_DASHBOARD;
  }

  return request<DashboardData>("/manager/dashboard");
}
