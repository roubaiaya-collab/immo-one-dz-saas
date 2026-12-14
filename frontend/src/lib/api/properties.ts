import type {
  PropertiesData,
  Property,
  PropertyForm,
} from "@/app/manager/properties/types";

import { bffRequest } from "./bff-client";
import {
  toPropertiesData,
  toProperty,
  toPropertyPayload,
} from "./manager-adapters";
import type { PropertyDto } from "./mappers";

export async function getPropertiesData(): Promise<PropertiesData> {
  const rows = await bffRequest<PropertyDto[]>("/api/properties");
  return toPropertiesData(rows);
}

export async function createProperty(
  form: PropertyForm,
): Promise<Property> {
  const dto = await bffRequest<PropertyDto>("/api/properties", {
    method: "POST",
    body: JSON.stringify(toPropertyPayload(form)),
  });

  return toProperty(dto);
}

export async function updateProperty(
  id: string,
  form: PropertyForm,
): Promise<Property> {
  const dto = await bffRequest<PropertyDto>(
    `/api/properties/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify(toPropertyPayload(form)),
    },
  );

  return toProperty(dto);
}

export async function updatePropertyStatus(
  id: string,
  status: string,
): Promise<Property> {
  const dto = await bffRequest<PropertyDto>(
    `/api/properties/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify({ status }),
    },
  );

  return toProperty(dto);
}

export async function archiveProperty(id: string): Promise<Property> {
  return updatePropertyStatus(id, "archived");
}
