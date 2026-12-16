import { bffRequest } from "@/lib/api/bff-client";

/**
 * Client navigateur des employés : passe exclusivement par le BFF Next.js
 * (même origine, cookie httpOnly). Le jeton Identity n'est jamais manipulé ici.
 */
export interface EmployeeDto {
  id: string;
  username: string;
  email: string;
  firstName: string;
  lastName: string;
  displayName: string;
  role: string;
  isActive: boolean;
  dateJoined: string | null;
}

export interface ManagerEmployeesResponse {
  employees: EmployeeDto[];
  canManage: boolean;
}

export interface EmployeeCreatePayload {
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  role: string;
  password: string;
}

export type EmployeeUpdatePayload = Partial<
  Pick<EmployeeCreatePayload, "email" | "first_name" | "last_name" | "role">
>;

export async function listEmployees(): Promise<ManagerEmployeesResponse> {
  const data = await bffRequest<ManagerEmployeesResponse>("/api/employees");
  return {
    employees: Array.isArray(data.employees) ? data.employees : [],
    canManage: data.canManage === true,
  };
}

export async function createEmployee(
  payload: EmployeeCreatePayload,
): Promise<EmployeeDto> {
  return bffRequest<EmployeeDto>("/api/employees", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateEmployee(
  id: string,
  payload: EmployeeUpdatePayload,
): Promise<EmployeeDto> {
  return bffRequest<EmployeeDto>(
    `/api/employees/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    },
  );
}

export async function setEmployeeActive(
  id: string,
  active: boolean,
): Promise<EmployeeDto> {
  const action = active ? "activate" : "deactivate";
  return bffRequest<EmployeeDto>(
    `/api/employees/${encodeURIComponent(id)}/${action}`,
    { method: "POST" },
  );
}
