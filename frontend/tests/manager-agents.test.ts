import assert from "node:assert/strict";
import { test } from "node:test";

import {
  filterEmployees,
  formatMemberSince,
  sortEmployees,
  summarizeEmployees,
  toManagerEmployee,
} from "@/lib/agents";
import {
  IdentityError,
  type IdentityEmployee,
} from "@/lib/auth/identity";
import type { UserRole } from "@/lib/auth/roles";
import {
  buildRefreshedSession,
  type SessionPayload,
} from "@/lib/auth/session";
import {
  handleManagerEmployees,
  toEmployeeDto,
  type ManagerEmployeesDependencies,
} from "@/lib/server/manager-employees";
import type { RefreshResult } from "@/lib/server/token-refresh";

const USER_ID = "11111111-1111-4111-8111-111111111111";
const AGENCY_ID = "22222222-2222-4222-8222-222222222222";

function makeSession(
  role: UserRole = "manager",
  options: {
    accessExpiresAt?: number;
    agency?: { id: string; name: string } | null;
  } = {},
): SessionPayload {
  return {
    v: 1,
    user: {
      id: USER_ID,
      username: role,
      email: `${role}@example.com`,
      displayName: `Utilisateur ${role}`,
      role,
      agency:
        options.agency === undefined
          ? { id: AGENCY_ID, name: "Agence Alger" }
          : options.agency,
    },
    accessToken: "access-old",
    refreshToken: "refresh-token",
    accessExpiresAt:
      options.accessExpiresAt ?? Date.now() + 10 * 60 * 1000,
    expiresAt: Date.now() + 24 * 60 * 60 * 1000,
  };
}

function employee(
  overrides: Partial<IdentityEmployee> = {},
): IdentityEmployee {
  return {
    id: "e1",
    username: "agent.one",
    email: "agent.one@example.dz",
    first_name: "Amine",
    last_name: "Belkacem",
    role: "agent",
    is_active: true,
    date_joined: "2025-09-01T10:00:00Z",
    ...overrides,
  };
}

interface Calls {
  listed: string[];
  saved: SessionPayload[];
  cleared: number;
  refreshed: number;
}

interface Harness {
  deps: ManagerEmployeesDependencies;
  calls: Calls;
}

function makeDeps(options: {
  session?: SessionPayload | null;
  now?: number;
  refresh?: (session: SessionPayload) => Promise<RefreshResult>;
  list?: (accessToken: string) => Promise<IdentityEmployee[]>;
} = {}): Harness {
  const calls: Calls = {
    listed: [],
    saved: [],
    cleared: 0,
    refreshed: 0,
  };

  const session =
    options.session === undefined ? makeSession() : options.session;

  const deps: ManagerEmployeesDependencies = {
    getSession: async () => session,
    refresh: async (current) => {
      calls.refreshed += 1;
      return options.refresh
        ? options.refresh(current)
        : { kind: "unavailable" };
    },
    saveSession: async (next) => {
      calls.saved.push(next);
    },
    clearSession: async () => {
      calls.cleared += 1;
    },
    listEmployees: async (accessToken) => {
      calls.listed.push(accessToken);
      return options.list ? options.list(accessToken) : [];
    },
    createEmployee: async () => {
      throw new Error("Écriture non testée dans ce fichier.");
    },
    updateEmployee: async () => {
      throw new Error("Écriture non testée dans ce fichier.");
    },
    setEmployeeActive: async () => {
      throw new Error("Écriture non testée dans ce fichier.");
    },
    now: () => options.now ?? Date.now(),
  };

  return { deps, calls };
}

async function body(response: Response): Promise<{
  error?: string;
  employees?: unknown[];
  canManage?: boolean;
}> {
  return (await response.json()) as {
    error?: string;
    employees?: unknown[];
    canManage?: boolean;
  };
}

test("sans session, l'annuaire répond 401", async () => {
  const { deps, calls } = makeDeps({ session: null });
  const response = await handleManagerEmployees(deps);

  assert.equal(response.status, 401);
  assert.match((await body(response)).error ?? "", /Authentification/);
  assert.equal(calls.listed.length, 0);
});

test("un agent et un super administrateur ne peuvent pas lire l'annuaire", async () => {
  for (const role of ["agent", "super_admin"] as const) {
    const { deps, calls } = makeDeps({ session: makeSession(role) });
    const response = await handleManagerEmployees(deps);

    assert.equal(response.status, 403, role);
    assert.equal(calls.listed.length, 0, role);
  }
});

test("un manager sans agence est refusé", async () => {
  const { deps, calls } = makeDeps({
    session: makeSession("manager", { agency: null }),
  });
  const response = await handleManagerEmployees(deps);

  assert.equal(response.status, 403);
  assert.equal(calls.listed.length, 0);
});

test("un manager lit les employés de son agence sans pouvoir les gérer", async () => {
  const { deps, calls } = makeDeps({
    list: async () => [
      employee(),
      employee({
        id: "e2",
        username: "manager.one",
        first_name: "Sara",
        last_name: "Mansouri",
        role: "manager",
      }),
    ],
  });

  const response = await handleManagerEmployees(deps);
  const payload = await body(response);

  assert.equal(response.status, 200);
  assert.equal(payload.canManage, false);
  assert.deepEqual(calls.listed, ["access-old"]);
  assert.equal(payload.employees?.length, 2);
  assert.deepEqual(payload.employees?.[0], {
    id: "e1",
    username: "agent.one",
    email: "agent.one@example.dz",
    firstName: "Amine",
    lastName: "Belkacem",
    displayName: "Amine Belkacem",
    role: "agent",
    isActive: true,
    dateJoined: "2025-09-01T10:00:00Z",
  });
});

test("un administrateur voit la capacité de gestion", async () => {
  const { deps } = makeDeps({ session: makeSession("admin") });
  const response = await handleManagerEmployees(deps);

  assert.equal(response.status, 200);
  assert.equal((await body(response)).canManage, true);
});

test("un jeton proche de l'expiration est rafraîchi avant l'appel", async () => {
  const now = Date.now();
  const session = makeSession("manager", {
    accessExpiresAt: now + 1_000,
  });
  const { deps, calls } = makeDeps({
    session,
    now,
    refresh: async (current) => {
      const next = buildRefreshedSession(
        current,
        "access-new",
        now + 10 * 60 * 1000,
      );
      return {
        kind: "refreshed",
        session: next,
        accessToken: "access-new",
      };
    },
    list: async () => [employee()],
  });

  const response = await handleManagerEmployees(deps);

  assert.equal(response.status, 200);
  assert.deepEqual(calls.listed, ["access-new"]);
  assert.equal(calls.saved.length, 1);
  assert.equal(calls.saved[0].accessToken, "access-new");
});

test("un rafraîchissement refusé invalide la session", async () => {
  const now = Date.now();
  const { deps, calls } = makeDeps({
    session: makeSession("manager", { accessExpiresAt: now + 1_000 }),
    now,
    refresh: async () => ({ kind: "invalid" }),
  });

  const response = await handleManagerEmployees(deps);

  assert.equal(response.status, 401);
  assert.equal(calls.cleared, 1);
  assert.equal(calls.listed.length, 0);
});

test("Identity indisponible avec jeton expiré ne produit pas de 401 trompeur", async () => {
  const now = Date.now();
  const { deps, calls } = makeDeps({
    session: makeSession("manager", { accessExpiresAt: now - 1_000 }),
    now,
    refresh: async () => ({ kind: "unavailable" }),
  });

  const response = await handleManagerEmployees(deps);

  assert.equal(response.status, 503);
  assert.equal(calls.cleared, 0);
  assert.equal(calls.listed.length, 0);
});

test("un refus 401 inattendu déclenche un seul rafraîchissement puis une nouvelle tentative", async () => {
  const now = Date.now();
  const session = makeSession("manager");
  let attempts = 0;

  const { deps, calls } = makeDeps({
    session,
    now,
    refresh: async (current) => {
      const next = buildRefreshedSession(
        current,
        "access-new",
        now + 10 * 60 * 1000,
      );
      return {
        kind: "refreshed",
        session: next,
        accessToken: "access-new",
      };
    },
    list: async (accessToken) => {
      attempts += 1;
      if (attempts === 1) {
        throw new IdentityError("Jeton refusé.", 401);
      }
      assert.equal(accessToken, "access-new");
      return [employee()];
    },
  });

  const response = await handleManagerEmployees(deps);

  assert.equal(response.status, 200);
  assert.equal(attempts, 2);
  assert.equal(calls.refreshed, 1);
  assert.deepEqual(calls.listed, ["access-old", "access-new"]);
});

test("un 401 persistant vide la session", async () => {
  const now = Date.now();
  const { deps, calls } = makeDeps({
    now,
    refresh: async (current) => {
      const next = buildRefreshedSession(
        current,
        "access-new",
        now + 10 * 60 * 1000,
      );
      return {
        kind: "refreshed",
        session: next,
        accessToken: "access-new",
      };
    },
    list: async () => {
      throw new IdentityError("Jeton refusé.", 401);
    },
  });

  const response = await handleManagerEmployees(deps);

  assert.equal(response.status, 401);
  assert.equal(calls.cleared, 1);
  assert.equal(calls.listed.length, 2);
});

test("un refus de permission d'Identity reste un 403 générique", async () => {
  const { deps } = makeDeps({
    list: async () => {
      throw new IdentityError("Réservé.", 403);
    },
  });

  const response = await handleManagerEmployees(deps);
  const payload = await body(response);

  assert.equal(response.status, 403);
  assert.match(payload.error ?? "", /droits/);
  assert.doesNotMatch(payload.error ?? "", /Réservé/);
});

test("une panne d'Identity devient un 503", async () => {
  const { deps } = makeDeps({
    list: async () => {
      throw new IdentityError("Indisponible.", 503);
    },
  });

  const response = await handleManagerEmployees(deps);

  assert.equal(response.status, 503);
});

test("le mapping serveur ne fabrique ni nom ni date", () => {
  assert.deepEqual(
    toEmployeeDto(
      employee({
        first_name: "  ",
        last_name: "",
        username: " agent.x ",
        email: " agent.x@example.dz ",
        is_active: false,
        date_joined: undefined,
      }),
    ),
    {
      id: "e1",
      username: "agent.x",
      email: "agent.x@example.dz",
      firstName: "",
      lastName: "",
      displayName: "agent.x",
      role: "agent",
      isActive: false,
      dateJoined: null,
    },
  );
});

test("le mapping client conserve le rôle inconnu et applique le libellé", () => {
  const known = toManagerEmployee({
    id: "e1",
    username: "manager.one",
    email: "manager.one@example.dz",
    firstName: "Sara",
    lastName: "Mansouri",
    displayName: "Sara Mansouri",
    role: "manager",
    isActive: true,
    dateJoined: null,
  });

  assert.equal(known.roleLabel, "Manager");
  assert.equal(known.displayName, "Sara Mansouri");

  const unknown = toManagerEmployee({
    id: "e2",
    username: "",
    email: "",
    firstName: "",
    lastName: "",
    displayName: "",
    role: "owner",
    isActive: true,
    dateJoined: null,
  });

  assert.equal(unknown.role, "owner");
  assert.equal(unknown.roleLabel, "owner");
  assert.equal(unknown.displayName, "Employé");
});

test("le tri est alphabétique et stable par identifiant", () => {
  const rows = [
    toManagerEmployee({
      id: "3",
      username: "z",
      email: "",
      firstName: "Yacine",
      lastName: "Haddad",
      displayName: "",
      role: "agent",
      isActive: true,
      dateJoined: null,
    }),
    toManagerEmployee({
      id: "1",
      username: "a",
      email: "",
      firstName: "Ahmed",
      lastName: "Benali",
      displayName: "",
      role: "agent",
      isActive: true,
      dateJoined: null,
    }),
    toManagerEmployee({
      id: "2",
      username: "s",
      email: "",
      firstName: "Sara",
      lastName: "Mansouri",
      displayName: "",
      role: "manager",
      isActive: false,
      dateJoined: null,
    }),
  ];

  assert.deepEqual(
    sortEmployees(rows).map((row) => row.id),
    ["1", "2", "3"],
  );
});

test("le résumé ne compte que des données réelles", () => {
  const rows = [
    toManagerEmployee({
      id: "1", username: "a", email: "", firstName: "", lastName: "",
      displayName: "A", role: "agent", isActive: true, dateJoined: null,
    }),
    toManagerEmployee({
      id: "2", username: "b", email: "", firstName: "", lastName: "",
      displayName: "B", role: "agent", isActive: false, dateJoined: null,
    }),
    toManagerEmployee({
      id: "3", username: "c", email: "", firstName: "", lastName: "",
      displayName: "C", role: "manager", isActive: true, dateJoined: null,
    }),
    toManagerEmployee({
      id: "4", username: "d", email: "", firstName: "", lastName: "",
      displayName: "D", role: "admin", isActive: true, dateJoined: null,
    }),
  ];

  assert.deepEqual(summarizeEmployees(rows), {
    total: 4,
    active: 3,
    inactive: 1,
    agents: 2,
    managers: 1,
    admins: 1,
  });
});

test("la recherche ignore la casse et les accents, et se combine aux filtres", () => {
  const rows = [
    toManagerEmployee({
      id: "1", username: "ahmed.benali", email: "ahmed@example.dz",
      firstName: "Ahmed", lastName: "Benali", displayName: "",
      role: "agent", isActive: true, dateJoined: null,
    }),
    toManagerEmployee({
      id: "2", username: "sara.mansouri", email: "sara@example.dz",
      firstName: "Sara", lastName: "Mansouri", displayName: "",
      role: "manager", isActive: false, dateJoined: null,
    }),
  ];

  assert.deepEqual(
    filterEmployees(rows, { query: "BÉNALI", role: "all", status: "all" })
      .map((row) => row.id),
    ["1"],
  );

  assert.deepEqual(
    filterEmployees(rows, {
      query: "",
      role: "manager",
      status: "inactive",
    }).map((row) => row.id),
    ["2"],
  );

  assert.deepEqual(
    filterEmployees(rows, {
      query: "example.dz",
      role: "agent",
      status: "inactive",
    }),
    [],
  );
});

test("la date d'adhésion ne décale jamais d'un jour", () => {
  const clean = (value: string) =>
    value.replace(/[\u200e\u200f\u202a-\u202e]/g, "");

  assert.equal(clean(formatMemberSince("2026-01-01T00:30:00Z")), "01/01/2026");
  assert.equal(clean(formatMemberSince("2025-12-31T23:30:00Z")), "01/01/2026");
  assert.equal(formatMemberSince(null), "—");
  assert.equal(formatMemberSince("pas-une-date"), "—");
});
