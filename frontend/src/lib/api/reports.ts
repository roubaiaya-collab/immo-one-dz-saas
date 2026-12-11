import {
  MOCK_REPORTS,
  updateMockReport,
} from "@/app/admin/reports/mock";

import type { Report, Outcome } from "@/app/admin/reports/types";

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

export async function getReports(): Promise<Report[]> {
  if (USE_MOCK || !API_URL) {
    return MOCK_REPORTS;
  }

  return request<Report[]>("/admin/reports");
}

export async function treatReport(
  id: number,
  outcome: Outcome
): Promise<Report[]> {
  if (USE_MOCK || !API_URL) {
    return updateMockReport(id, outcome);
  }

  return request<Report[]>(`/admin/reports/${id}/treat`, {
    method: "PATCH",
    body: JSON.stringify({ outcome }),
  });
}
