import type {
  EmployeeFilters,
  EmployeeSummary,
  ManagerEmployee,
  ManagerEmployeesData,
} from "@/app/manager/agents/types";

import { bffRequest } from "@/lib/api/bff-client";
import type {
  EmployeeDto,
  ManagerEmployeesResponse,
} from "@/lib/api/employees";
import { ROLE_LABEL, type UserRole } from "@/lib/auth/roles";

const UNKNOWN_ROLE = "Rôle inconnu";
const UNKNOWN_DATE = "—";

const MEMBER_SINCE_FORMATTER = new Intl.DateTimeFormat("fr-DZ", {
  timeZone: "Africa/Algiers",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function roleLabel(role: string): string {
  return ROLE_LABEL[role as UserRole] ?? (role || UNKNOWN_ROLE);
}

/**
 * Une date d'adhésion est un instant ISO : elle est rendue dans le fuseau
 * métier, jamais dans le fuseau de la machine du navigateur.
 */
export function formatMemberSince(value: string | null): string {
  if (!value) return UNKNOWN_DATE;

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return UNKNOWN_DATE;

  return MEMBER_SINCE_FORMATTER.format(date);
}

export function toManagerEmployee(dto: EmployeeDto): ManagerEmployee {
  const firstName = text(dto.firstName);
  const lastName = text(dto.lastName);
  const username = text(dto.username);
  const role = text(dto.role);

  return {
    id: text(dto.id),
    username,
    email: text(dto.email),
    firstName,
    lastName,
    displayName:
      [firstName, lastName].filter(Boolean).join(" ") ||
      username ||
      "Employé",
    role,
    roleLabel: roleLabel(role),
    isActive: dto.isActive === true,
    dateJoined: text(dto.dateJoined) || null,
  };
}

export function sortEmployees(
  employees: readonly ManagerEmployee[],
): ManagerEmployee[] {
  return [...employees].sort((left, right) => {
    const byName = left.displayName.localeCompare(right.displayName, "fr", {
      sensitivity: "base",
    });
    if (byName !== 0) return byName;

    return left.username.localeCompare(right.username, "fr", {
      sensitivity: "base",
    });
  });
}

function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("fr")
    .trim();
}

export function filterEmployees(
  employees: readonly ManagerEmployee[],
  filters: EmployeeFilters,
): ManagerEmployee[] {
  const query = normalize(filters.query);

  return employees.filter((employee) => {
    if (filters.role !== "all" && employee.role !== filters.role) {
      return false;
    }
    if (filters.status === "active" && !employee.isActive) return false;
    if (filters.status === "inactive" && employee.isActive) return false;
    if (!query) return true;

    return [employee.displayName, employee.username, employee.email].some(
      (field) => normalize(field).includes(query),
    );
  });
}

export function summarizeEmployees(
  employees: readonly ManagerEmployee[],
): EmployeeSummary {
  const summary: EmployeeSummary = {
    total: employees.length,
    active: 0,
    inactive: 0,
    agents: 0,
    managers: 0,
    admins: 0,
  };

  for (const employee of employees) {
    if (employee.isActive) summary.active += 1;
    else summary.inactive += 1;

    if (employee.role === "agent") summary.agents += 1;
    else if (employee.role === "manager") summary.managers += 1;
    else if (employee.role === "admin") summary.admins += 1;
  }

  return summary;
}

/**
 * Charge l'annuaire de l'agence via le BFF. Le jeton de session reste dans le
 * cookie httpOnly : le navigateur ne voit jamais de jeton d'accès.
 */
export async function getManagerEmployees(): Promise<ManagerEmployeesData> {
  const data = await bffRequest<ManagerEmployeesResponse>("/api/employees");
  const rows = Array.isArray(data.employees) ? data.employees : [];

  return {
    employees: sortEmployees(
      rows
        .map(toManagerEmployee)
        .filter((employee) => employee.id !== ""),
    ),
    canManage: data.canManage === true,
  };
}
