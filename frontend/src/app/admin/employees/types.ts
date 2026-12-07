export type EmployeeRole = "Manager" | "Agent";

export type EmployeeStatus = "Actif" | "Inactif";

export interface Employee {
  id: number;
  name: string;
  email: string;
  role: EmployeeRole;
  status: EmployeeStatus;
}

export interface EmployeeForm {
  name: string;
  email: string;
  role: EmployeeRole;
}