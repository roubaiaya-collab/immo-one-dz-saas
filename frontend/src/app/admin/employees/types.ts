import type { EmployeeDto } from "@/lib/api/employees";

export type { EmployeeDto };

/** Rôles proposés à la création et à la modification d'un employé. */
export type EditableRole = "manager" | "agent";

export type EmployeeFormRole = EditableRole | "admin";

export type EmployeeRoleFilter = "all" | EditableRole;

/** Ligne prête à l'affichage dans le tableau de gestion des employés. */
export interface EmployeeRow {
  id: string;
  username: string;
  displayName: string;
  email: string;
  role: string;
  roleLabel: string;
  isActive: boolean;
  statusLabel: string;
  dateJoined: string | null;
}

export interface EmployeeForm {
  username: string;
  firstName: string;
  lastName: string;
  email: string;
  role: EmployeeFormRole;
  password: string;
}

export type EmployeeFieldErrors = Record<string, string[]>;
