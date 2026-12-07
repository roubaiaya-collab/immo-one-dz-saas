import { MOCK_ADMIN_DASHBOARD } from "@/app/admin/mock";
import type { AdminDashboardData } from "@/app/admin/types";

// MODE TEST
const USE_MOCK = true;

const API_URL = process.env.NEXT_PUBLIC_API_URL;

async function request<T>(path: string): Promise<T> {
  if (!API_URL) {
    throw new Error("API URL non configurée.");
  }

  const response = await fetch(`${API_URL}${path}`, {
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

export async function getAdminDashboard(): Promise<AdminDashboardData> {
  if (USE_MOCK || !API_URL) {
    return MOCK_ADMIN_DASHBOARD;
  }

  return request<AdminDashboardData>("/admin/dashboard");
}
