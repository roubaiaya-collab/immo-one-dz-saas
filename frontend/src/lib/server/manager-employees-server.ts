import {
  createEmployee,
  fetchAgencyEmployees,
  setEmployeeActive,
  updateEmployee,
} from "@/lib/auth/identity";
import {
  clearSessionCookie,
  getSession,
  saveRefreshedSession,
} from "@/lib/auth/session.server";

import type { ManagerEmployeesDependencies } from "./manager-employees";
import { refreshSession } from "./token-refresh";

/** Dépendances réelles des route handlers des employés. */
export const managerEmployeesServerDeps: ManagerEmployeesDependencies = {
  getSession,
  refresh: refreshSession,
  saveSession: saveRefreshedSession,
  clearSession: clearSessionCookie,
  listEmployees: (accessToken) => fetchAgencyEmployees(accessToken),
  createEmployee: (accessToken, payload) => createEmployee(accessToken, payload),
  updateEmployee: (accessToken, id, payload) =>
    updateEmployee(accessToken, id, payload),
  setEmployeeActive: (accessToken, id, active) =>
    setEmployeeActive(accessToken, id, active),
  now: () => Date.now(),
};
