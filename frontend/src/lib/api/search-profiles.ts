import type {
  ActiveDemand,
  DemandForm,
} from "@/app/manager/clients/types";

import { bffRequest } from "./bff-client";
import {
  toSearchProfile,
  toSearchProfilePayload,
} from "./manager-adapters";
import type { SearchProfileDto } from "./mappers";

export async function getSearchProfiles(): Promise<ActiveDemand[]> {
  const rows = await bffRequest<SearchProfileDto[]>("/api/search-profiles");
  return rows.map(toSearchProfile);
}

export async function createSearchProfile(
  clientId: string,
  form: DemandForm,
): Promise<ActiveDemand> {
  const dto = await bffRequest<SearchProfileDto>("/api/search-profiles", {
    method: "POST",
    body: JSON.stringify(toSearchProfilePayload(form, clientId)),
  });

  return toSearchProfile(dto);
}

export async function updateSearchProfile(
  id: string,
  form: DemandForm,
): Promise<ActiveDemand> {
  const dto = await bffRequest<SearchProfileDto>(
    `/api/search-profiles/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify(toSearchProfilePayload(form)),
    },
  );

  return toSearchProfile(dto);
}

export async function deleteSearchProfile(id: string): Promise<void> {
  await bffRequest<void>(
    `/api/search-profiles/${encodeURIComponent(id)}`,
    { method: "DELETE" },
  );
}
