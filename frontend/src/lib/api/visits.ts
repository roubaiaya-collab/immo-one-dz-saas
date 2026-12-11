import { getMockVisitsCalendarData } from "@/app/manager/visits/mock";

import type { VisitsCalendarData } from "@/app/manager/visits/types";

const USE_MOCK = true;
const API_URL = process.env.NEXT_PUBLIC_API_URL;

async function request<T>(path: string): Promise<T> {
  if (!API_URL) {
    throw new Error("API URL non configurée.");
  }

  const response = await fetch(`${API_URL}${path}`);

  if (!response.ok) {
    throw new Error(`Erreur API : ${response.status}`);
  }

  return response.json() as Promise<T>;
}

export async function getVisitsCalendarData(): Promise<VisitsCalendarData> {
  if (USE_MOCK || !API_URL) {
    return getMockVisitsCalendarData();
  }

  return request<VisitsCalendarData>("/manager/visits");
}