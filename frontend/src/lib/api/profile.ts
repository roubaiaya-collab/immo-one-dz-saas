import {
  MOCK_AGENCY_PROFILE,
  updateMockAgencyProfile,
} from "@/app/admin/profile/mock";

import type { AgencyProfile } from "@/app/admin/profile/types";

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

export async function getAgencyProfile(): Promise<AgencyProfile> {
  if (USE_MOCK || !API_URL) {
    return MOCK_AGENCY_PROFILE;
  }

  return request<AgencyProfile>("/admin/profile");
}

export async function saveAgencyProfile(
  data: AgencyProfile
): Promise<AgencyProfile> {
  if (USE_MOCK || !API_URL) {
    return updateMockAgencyProfile(data);
  }

  return request<AgencyProfile>("/admin/profile", {
    method: "PUT",
    body: JSON.stringify(data),
  });
}
