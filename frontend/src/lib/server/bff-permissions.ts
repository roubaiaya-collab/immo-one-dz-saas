import type { UserRole } from "@/lib/auth/roles";

export type BffResource =
  | "properties"
  | "clients"
  | "search-profiles"
  | "visits";

export type BffAction = "list" | "create" | "update" | "delete";

type ActionMatrix = Record<BffAction, readonly UserRole[]>;

const DENY_ALL: readonly UserRole[] = [];

const MATRIX: Record<BffResource, ActionMatrix> = {
  properties: {
    list: ["admin", "manager", "agent"],
    create: ["admin", "manager"],
    update: ["admin", "manager"],
    delete: DENY_ALL,
  },
  clients: {
    list: ["admin", "manager", "agent"],
    create: ["admin", "manager"],
    update: ["admin", "manager", "agent"],
    delete: ["admin", "manager"],
  },
  "search-profiles": {
    list: ["admin", "manager", "agent"],
    create: ["admin", "manager"],
    update: ["admin", "manager"],
    delete: ["admin", "manager"],
  },
  visits: {
    list: ["admin", "manager", "agent"],
    create: ["admin", "manager", "agent"],
    update: ["admin", "manager", "agent"],
    delete: ["admin", "manager", "agent"],
  },
};

export function canAccessResource(
  role: UserRole,
  resource: BffResource,
  action: BffAction,
): boolean {
  return MATRIX[resource][action].includes(role);
}

export function isAgencyRole(role: UserRole): boolean {
  return role === "admin" || role === "manager" || role === "agent";
}
