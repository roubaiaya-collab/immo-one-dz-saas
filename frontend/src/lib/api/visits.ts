import type {
  Visit,
  VisitForm,
  VisitOptions,
  VisitStatus,
} from "@/app/manager/visits/types";

import { toVisitStatusPayload } from "./agent-adapters";
import { bffRequest } from "./bff-client";
import {
  toVisit,
  toVisitOptions,
  toVisitPayload,
} from "./manager-adapters";
import type { ClientDto, PropertyDto, VisitDto } from "./mappers";

export async function getVisits(): Promise<Visit[]> {
  const rows = await bffRequest<VisitDto[]>("/api/visits");
  return rows.map(toVisit);
}

export async function createVisit(form: VisitForm): Promise<Visit> {
  const dto = await bffRequest<VisitDto>("/api/visits", {
    method: "POST",
    body: JSON.stringify(toVisitPayload(form)),
  });

  return toVisit(dto);
}

export async function updateVisit(
  id: string,
  form: VisitForm,
): Promise<Visit> {
  const dto = await bffRequest<VisitDto>(
    `/api/visits/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify(toVisitPayload(form)),
    },
  );

  return toVisit(dto);
}

export async function deleteVisit(id: string): Promise<void> {
  await bffRequest<void>(`/api/visits/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export async function updateVisitStatus(
  id: string,
  status: VisitStatus,
): Promise<Visit> {
  const dto = await bffRequest<VisitDto>(
    `/api/visits/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify(toVisitStatusPayload(status)),
    },
  );

  return toVisit(dto);
}

export async function getVisitOptions(): Promise<VisitOptions> {
  const [clients, properties] = await Promise.all([
    bffRequest<ClientDto[]>("/api/clients"),
    bffRequest<PropertyDto[]>("/api/properties"),
  ]);

  return toVisitOptions(clients, properties);
}
