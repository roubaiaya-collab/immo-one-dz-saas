import type {
  AvailableProperty,
  Client,
  ClientForm,
  ClientStatus,
  ClientsData,
} from "@/app/manager/clients/types";

import { bffRequest } from "./bff-client";
import {
  toAvailableProperty,
  toClient,
  toClientPayload,
} from "./manager-adapters";
import type { ClientDto, PropertyDto } from "./mappers";
import { getSearchProfiles } from "./search-profiles";

export async function getClientsData(): Promise<ClientsData> {
  const [clients, demands] = await Promise.all([
    bffRequest<ClientDto[]>("/api/clients"),
    getSearchProfiles(),
  ]);

  return {
    clients: clients.map(toClient),
    demands,
  };
}

export async function createClient(form: ClientForm): Promise<Client> {
  const dto = await bffRequest<ClientDto>("/api/clients", {
    method: "POST",
    body: JSON.stringify(toClientPayload(form)),
  });

  return toClient(dto);
}

export async function updateClient(
  id: string,
  form: ClientForm,
): Promise<Client> {
  const dto = await bffRequest<ClientDto>(
    `/api/clients/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify(toClientPayload(form)),
    },
  );

  return toClient(dto);
}

export async function updateClientStatus(
  id: string,
  status: ClientStatus,
): Promise<Client> {
  const dto = await bffRequest<ClientDto>(
    `/api/clients/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify({ commercial_status: status }),
    },
  );

  return toClient(dto);
}

export async function deleteClient(id: string): Promise<void> {
  await bffRequest<void>(`/api/clients/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export async function getAvailableProperties(): Promise<
  AvailableProperty[]
> {
  const rows = await bffRequest<PropertyDto[]>(
    "/api/properties?status=available",
  );

  return rows.map(toAvailableProperty);
}
