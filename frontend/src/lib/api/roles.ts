import {
  MOCK_PERMISSIONS,
  updateMockPermissions,
} from "@/app/admin/roles/mock";

import type { Permission } from "@/app/admin/roles/types";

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

export async function getPermissions(): Promise<Permission[]> {
  if (USE_MOCK || !API_URL) {
    return MOCK_PERMISSIONS;
  }

  return request<Permission[]>("/admin/roles/permissions");
}

export async function savePermissions(
  permissions: Permission[]
): Promise<Permission[]> {
  if (USE_MOCK || !API_URL) {
    return updateMockPermissions(permissions);
  }

  return request<Permission[]>("/admin/roles/permissions", {
    method: "PUT",
    body: JSON.stringify({ permissions }),
  });
}