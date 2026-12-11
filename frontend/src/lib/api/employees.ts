import { MOCK_EMPLOYEES } from "@/app/admin/employees/mock";
import type { Employee } from "@/app/admin/employees/types";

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

export async function getEmployees(): Promise<Employee[]> {
  if (USE_MOCK || !API_URL) {
    return MOCK_EMPLOYEES;
  }

  return request<Employee[]>("/admin/employees");
}
