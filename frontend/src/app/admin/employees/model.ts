import { apiErrorMessage, apiFieldErrors } from "@/lib/api/bff-client";
import type {
  EmployeeCreatePayload,
  EmployeeDto,
  EmployeeUpdatePayload,
} from "@/lib/api/employees";
import { ROLE_LABEL, type UserRole } from "@/lib/auth/roles";

import type {
  EmployeeFieldErrors,
  EmployeeForm,
  EmployeeFormRole,
  EmployeeRoleFilter,
  EmployeeRow,
} from "./types";

export const ROLE_FILTERS: readonly {
  value: EmployeeRoleFilter;
  label: string;
}[] = [
  { value: "all", label: "Tous" },
  { value: "manager", label: "Managers" },
  { value: "agent", label: "Agents" },
];

export const ROLE_OPTIONS: readonly {
  value: EmployeeFormRole;
  label: string;
}[] = [
  { value: "manager", label: ROLE_LABEL.manager },
  { value: "agent", label: ROLE_LABEL.agent },
];

export const EMPTY_EMPLOYEE_FORM: EmployeeForm = {
  username: "",
  firstName: "",
  lastName: "",
  email: "",
  role: "agent",
  password: "",
};

const CREATE_ROLES: readonly EmployeeFormRole[] = ["manager", "agent"];
const EDIT_ROLES: readonly EmployeeFormRole[] = [
  "manager",
  "agent",
  "admin",
];

export function formFromEmployee(employee: EmployeeDto): EmployeeForm {
  const role: EmployeeFormRole = EDIT_ROLES.includes(
    employee.role as EmployeeFormRole,
  )
    ? (employee.role as EmployeeFormRole)
    : "agent";

  return {
    username: employee.username,
    firstName: employee.firstName,
    lastName: employee.lastName,
    email: employee.email,
    role,
    // Le mot de passe n'est jamais pré-rempli : il n'existe que côté Identity.
    password: "",
  };
}

/** Le rôle administrateur n'est proposé que pour un compte qui l'a déjà. */
export function roleOptionsFor(
  form: EmployeeForm,
): readonly { value: EmployeeFormRole; label: string }[] {
  return form.role === "admin"
    ? [...ROLE_OPTIONS, { value: "admin", label: ROLE_LABEL.admin }]
    : ROLE_OPTIONS;
}

export function validateEmployeeForm(
  form: EmployeeForm,
  mode: "create" | "edit",
): EmployeeFieldErrors {
  const fields: EmployeeFieldErrors = {};

  if (mode === "create" && !form.username.trim()) {
    fields.username = ["Le nom d'utilisateur est obligatoire."];
  }
  if (!form.email.trim()) {
    fields.email = ["L'adresse e-mail est obligatoire."];
  }
  if (mode === "create" && form.password.length === 0) {
    fields.password = ["Le mot de passe initial est obligatoire."];
  }

  const allowed = mode === "create" ? CREATE_ROLES : EDIT_ROLES;
  if (!allowed.includes(form.role)) {
    fields.role = ["Rôle non autorisé."];
  }

  return fields;
}

export function hasFieldErrors(fields: EmployeeFieldErrors): boolean {
  return Object.keys(fields).length > 0;
}

export function buildCreatePayload(form: EmployeeForm): EmployeeCreatePayload {
  return {
    username: form.username.trim(),
    email: form.email.trim(),
    first_name: form.firstName.trim(),
    last_name: form.lastName.trim(),
    role: form.role,
    // Le mot de passe initial n'est jamais rogné : les espaces peuvent être voulus.
    password: form.password,
  };
}

/** Seuls email, prénom, nom et rôle sont modifiables (jamais identité/statut). */
export function buildUpdatePayload(form: EmployeeForm): EmployeeUpdatePayload {
  return {
    email: form.email.trim(),
    first_name: form.firstName.trim(),
    last_name: form.lastName.trim(),
    role: form.role,
  };
}

export interface EmployeeApiError {
  message: string;
  fields: EmployeeFieldErrors;
}

export function toApiError(error: unknown, fallback: string): EmployeeApiError {
  return {
    message: apiErrorMessage(error, fallback),
    fields: apiFieldErrors(error),
  };
}

function roleLabel(role: string): string {
  return ROLE_LABEL[role as UserRole] ?? role;
}

/**
 * Construit les lignes visibles du tableau : l'administrateur connecté est
 * exclu (il ne peut ni changer son rôle ni se désactiver), le filtre de rôle
 * est appliqué, et le statut découle uniquement de `isActive`.
 */
export function toEmployeeRows(
  employees: readonly EmployeeDto[],
  currentUserId: string,
  filter: EmployeeRoleFilter,
): EmployeeRow[] {
  return employees
    .filter((employee) => employee.id !== currentUserId)
    .filter((employee) => filter === "all" || employee.role === filter)
    .map((employee) => {
      const isActive = employee.isActive === true;

      return {
        id: employee.id,
        username: employee.username,
        displayName:
          employee.displayName || employee.username || "Employé",
        email: employee.email,
        role: employee.role,
        roleLabel: roleLabel(employee.role),
        isActive,
        statusLabel: isActive ? "Actif" : "Inactif",
        dateJoined: employee.dateJoined,
      };
    });
}

export type EmployeesStatus = "loading" | "ready" | "error";

export interface EmployeesState {
  status: EmployeesStatus;
  employees: EmployeeDto[];
  error: string | null;
  refreshing: boolean;
  submitting: boolean;
  submitError: string | null;
  fieldErrors: EmployeeFieldErrors;
  pendingToggleId: string | null;
  actionError: string | null;
  notice: string | null;
}

export const initialEmployeesState: EmployeesState = {
  status: "loading",
  employees: [],
  error: null,
  refreshing: false,
  submitting: false,
  submitError: null,
  fieldErrors: {},
  pendingToggleId: null,
  actionError: null,
  notice: null,
};

export type EmployeesAction =
  | { type: "load/start" }
  | { type: "load/success"; employees: EmployeeDto[] }
  | { type: "load/error"; message: string }
  | { type: "submit/start" }
  | {
      type: "submit/error";
      message: string;
      fields: EmployeeFieldErrors;
    }
  | { type: "submit/success"; employee: EmployeeDto; notice: string }
  | { type: "toggle/start"; id: string }
  | { type: "toggle/success"; employee: EmployeeDto; notice: string }
  | { type: "toggle/error"; message: string }
  | { type: "notice/clear" }
  | { type: "action-error/clear" };

function upsert(
  employees: readonly EmployeeDto[],
  employee: EmployeeDto,
): EmployeeDto[] {
  if (!employees.some((item) => item.id === employee.id)) {
    return [...employees, employee];
  }
  return employees.map((item) =>
    item.id === employee.id ? employee : item,
  );
}

export function employeesReducer(
  state: EmployeesState,
  action: EmployeesAction,
): EmployeesState {
  switch (action.type) {
    case "load/start":
      return {
        ...state,
        status: state.status === "ready" ? "ready" : "loading",
        refreshing: state.status === "ready",
        error: null,
      };
    case "load/success":
      return {
        ...state,
        status: "ready",
        employees: action.employees,
        error: null,
        refreshing: false,
      };
    case "load/error":
      return {
        ...state,
        status: state.status === "ready" ? "ready" : "error",
        error: action.message,
        refreshing: false,
      };
    case "submit/start":
      // Ignore une seconde soumission tant que la première est en vol.
      if (state.submitting) return state;
      return {
        ...state,
        submitting: true,
        submitError: null,
        fieldErrors: {},
        actionError: null,
        notice: null,
      };
    case "submit/error":
      return {
        ...state,
        submitting: false,
        submitError: action.message,
        fieldErrors: action.fields,
      };
    case "submit/success":
      return {
        ...state,
        submitting: false,
        submitError: null,
        fieldErrors: {},
        employees: upsert(state.employees, action.employee),
        notice: action.notice,
      };
    case "toggle/start":
      // Ignore un second changement de statut tant qu'un autre est en vol.
      if (state.pendingToggleId !== null) return state;
      return {
        ...state,
        pendingToggleId: action.id,
        actionError: null,
        notice: null,
      };
    case "toggle/success":
      return {
        ...state,
        employees: upsert(state.employees, action.employee),
        pendingToggleId: null,
        actionError: null,
        notice: action.notice,
      };
    case "toggle/error":
      return {
        ...state,
        pendingToggleId: null,
        actionError: action.message,
      };
    case "notice/clear":
      return { ...state, notice: null };
    case "action-error/clear":
      return { ...state, actionError: null };
  }
}
