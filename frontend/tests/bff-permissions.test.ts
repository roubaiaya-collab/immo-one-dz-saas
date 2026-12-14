import assert from "node:assert/strict";
import { test } from "node:test";

import type { UserRole } from "@/lib/auth/roles";
import {
  canAccessResource,
  isAgencyRole,
  type BffAction,
  type BffResource,
} from "@/lib/server/bff-permissions";

const RESOURCES: BffResource[] = [
  "properties",
  "clients",
  "search-profiles",
  "visits",
];

const ACTIONS: BffAction[] = ["list", "create", "update", "delete"];

const ALLOWED: Record<BffResource, Record<BffAction, UserRole[]>> = {
  properties: {
    list: ["admin", "manager", "agent"],
    create: ["admin", "manager"],
    update: ["admin", "manager"],
    delete: [],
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

test("la matrice d'autorisation correspond au périmètre approuvé", () => {
  const roles: UserRole[] = ["super_admin", "admin", "manager", "agent"];

  for (const resource of RESOURCES) {
    for (const action of ACTIONS) {
      for (const role of roles) {
        assert.equal(
          canAccessResource(role, resource, action),
          ALLOWED[resource][action].includes(role),
          `${role} / ${resource} / ${action}`,
        );
      }
    }
  }
});

test("super_admin est toujours refusé", () => {
  for (const resource of RESOURCES) {
    for (const action of ACTIONS) {
      assert.equal(canAccessResource("super_admin", resource, action), false);
    }
  }
});

test("seuls admin, manager et agent sont des rôles d'agence", () => {
  assert.equal(isAgencyRole("super_admin"), false);
  assert.equal(isAgencyRole("admin"), true);
  assert.equal(isAgencyRole("manager"), true);
  assert.equal(isAgencyRole("agent"), true);
});
