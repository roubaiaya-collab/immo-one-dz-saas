import {
  createMockClient,
  createMockDemand,
  deleteMockClient,
  deleteMockDemand,
  getMockAvailableProperties,
  getMockClientsData,
  updateMockClient,
  updateMockClientStatus,
  updateMockDemand,
} from "@/app/manager/clients/mock";

import type {
  ActiveDemand,
  AvailableProperty,
  Client,
  ClientStatus,
  ClientsData,
} from "@/app/manager/clients/types";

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
    throw new Error(`Erreur API : ${response.status}`);
  }

  return response.json() as Promise<T>;
}

/* ---------- CLIENTS ---------- */

export async function getClientsData(): Promise<ClientsData> {
  if (USE_MOCK || !API_URL) {
    return getMockClientsData();
  }

  return request<ClientsData>("/manager/clients");
}

export async function createClient(
  input: Omit<Client, "id">
): Promise<ClientsData> {
  if (USE_MOCK || !API_URL) {
    return createMockClient(input);
  }

  return request<ClientsData>("/manager/clients", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function updateClient(
  clientId: number,
  input: Omit<Client, "id">
): Promise<ClientsData> {
  if (USE_MOCK || !API_URL) {
    return updateMockClient(clientId, input);
  }

  return request<ClientsData>(
    `/manager/clients/${clientId}`,
    {
      method: "PUT",
      body: JSON.stringify(input),
    }
  );
}

export async function deleteClient(
  clientId: number
): Promise<ClientsData> {
  if (USE_MOCK || !API_URL) {
    return deleteMockClient(clientId);
  }

  return request<ClientsData>(
    `/manager/clients/${clientId}`,
    {
      method: "DELETE",
    }
  );
}

export async function updateClientStatus(
  clientId: number,
  status: ClientStatus
): Promise<ClientsData> {
  if (USE_MOCK || !API_URL) {
    return updateMockClientStatus(clientId, status);
  }

  return request<ClientsData>(
    `/manager/clients/${clientId}/status`,
    {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }
  );
}

/* ---------- DEMANDS ---------- */

export async function createDemand(
  input: Omit<ActiveDemand, "id">
): Promise<ClientsData> {
  if (USE_MOCK || !API_URL) {
    return createMockDemand(input);
  }

  return request<ClientsData>("/manager/demands", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function updateDemand(
  demandId: number,
  input: Omit<ActiveDemand, "id">
): Promise<ClientsData> {
  if (USE_MOCK || !API_URL) {
    return updateMockDemand(demandId, input);
  }

  return request<ClientsData>(
    `/manager/demands/${demandId}`,
    {
      method: "PUT",
      body: JSON.stringify(input),
    }
  );
}

export async function deleteDemand(
  demandId: number
): Promise<ClientsData> {
  if (USE_MOCK || !API_URL) {
    return deleteMockDemand(demandId);
  }

  return request<ClientsData>(
    `/manager/demands/${demandId}`,
    {
      method: "DELETE",
    }
  );
}

/* ---------- AVAILABLE PROPERTIES ---------- */

export async function getAvailableProperties(): Promise<
  AvailableProperty[]
> {
  if (USE_MOCK || !API_URL) {
    return getMockAvailableProperties();
  }

  return request<AvailableProperty[]>(
    "/manager/properties?status=Disponible"
  );
}