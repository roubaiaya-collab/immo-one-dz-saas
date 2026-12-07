import { updateMockPropertyStatus } from "@/app/manager/properties/mock";
import type { Status } from "@/app/manager/properties/types";
import {
  getMockProperties,
  addMockProperty,
} from "@/app/manager/properties/mock";

import type {
  PropertiesData,
  PropertyForm,
} from "@/app/manager/properties/types";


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

// Récupérer les biens immobiliers
export async function getPropertiesData(): Promise<PropertiesData> {
  if (USE_MOCK || !API_URL) {
    return getMockProperties();
  }

  return request<PropertiesData>("/properties");
}

// Ajouter un nouveau bien
export async function createProperty(
  data: PropertyForm
): Promise<PropertiesData> {
  if (USE_MOCK || !API_URL) {
    return addMockProperty(data);
  }

  return request<PropertiesData>("/properties", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function updatePropertyStatus(
  ref: string,
  status: Status
): Promise<PropertiesData> {
  if (USE_MOCK || !API_URL) {
    return updateMockPropertyStatus(ref, status);
  }

  return request<PropertiesData>(`/properties/${ref}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}

