import assert from "node:assert/strict";
import { test } from "node:test";

import { ApiError } from "@/lib/api/bff-client";
import type { EmployeeDto } from "@/lib/api/employees";
import {
  EMPTY_EMPLOYEE_FORM,
  buildCreatePayload,
  buildUpdatePayload,
  employeesReducer,
  formFromEmployee,
  hasFieldErrors,
  initialEmployeesState,
  roleOptionsFor,
  toApiError,
  toEmployeeRows,
  validateEmployeeForm,
  type EmployeesState,
} from "@/app/admin/employees/model";

const SELF_ID = "00000000-0000-4000-8000-000000000001";

function employee(
  overrides: Partial<EmployeeDto> = {},
): EmployeeDto {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    username: "agent.one",
    email: "agent.one@example.dz",
    firstName: "Amine",
    lastName: "Belkacem",
    displayName: "Amine Belkacem",
    role: "agent",
    isActive: true,
    dateJoined: "2025-09-01T10:00:00Z",
    ...overrides,
  };
}

function ready(employees: EmployeeDto[]): EmployeesState {
  return employeesReducer(initialEmployeesState, {
    type: "load/success",
    employees,
  });
}

// --- Listing ---------------------------------------------------------------

test("liste réelle : les lignes reprennent les données du backend et excluent l'administrateur connecté", () => {
  const rows = toEmployeeRows(
    [
      employee({
        id: SELF_ID,
        username: "admin.agence",
        role: "admin",
        displayName: "Administrateur",
      }),
      employee(),
      employee({
        id: "22222222-2222-4222-8222-222222222222",
        username: "manager.one",
        email: "manager.one@example.dz",
        firstName: "Sara",
        lastName: "Mansouri",
        displayName: "Sara Mansouri",
        role: "manager",
        isActive: false,
      }),
    ],
    SELF_ID,
    "all",
  );

  assert.equal(rows.length, 2);
  assert.deepEqual(
    rows.map((row) => row.username),
    ["agent.one", "manager.one"],
  );
  assert.deepEqual(rows[0], {
    id: "11111111-1111-4111-8111-111111111111",
    username: "agent.one",
    displayName: "Amine Belkacem",
    email: "agent.one@example.dz",
    role: "agent",
    roleLabel: "Agent",
    isActive: true,
    statusLabel: "Actif",
    dateJoined: "2025-09-01T10:00:00Z",
  });
  assert.equal(rows[1].roleLabel, "Manager");
  assert.equal(rows[1].isActive, false);
  assert.equal(rows[1].statusLabel, "Inactif");
});

test("le statut affiché découle uniquement de isActive", () => {
  const rows = toEmployeeRows(
    [employee({ isActive: false }), employee({ id: "e2", isActive: true })],
    SELF_ID,
    "all",
  );

  assert.deepEqual(
    rows.map((row) => [row.username, row.statusLabel]),
    [
      ["agent.one", "Inactif"],
      ["agent.one", "Actif"],
    ],
  );
});

test("les filtres de rôle limitent les lignes affichées", () => {
  const employees = [
    employee(),
    employee({ id: "e2", username: "manager.one", role: "manager" }),
  ];

  assert.deepEqual(
    toEmployeeRows(employees, SELF_ID, "manager").map((row) => row.username),
    ["manager.one"],
  );
  assert.deepEqual(
    toEmployeeRows(employees, SELF_ID, "agent").map((row) => row.username),
    ["agent.one"],
  );
});

test("une liste vide ou réduite au seul administrateur ne produit aucune ligne", () => {
  assert.deepEqual(toEmployeeRows([], SELF_ID, "all"), []);
  assert.deepEqual(
    toEmployeeRows([employee({ id: SELF_ID })], SELF_ID, "all"),
    [],
  );
});

// --- États de chargement et d'erreur --------------------------------------

test("chargement initial, succès puis liste vide", () => {
  assert.equal(initialEmployeesState.status, "loading");
  assert.deepEqual(initialEmployeesState.employees, []);

  const loading = employeesReducer(initialEmployeesState, {
    type: "load/start",
  });
  assert.equal(loading.status, "loading");

  const empty = employeesReducer(loading, {
    type: "load/success",
    employees: [],
  });
  assert.equal(empty.status, "ready");
  assert.equal(empty.error, null);
  assert.equal(empty.refreshing, false);
  assert.deepEqual(toEmployeeRows(empty.employees, SELF_ID, "all"), []);
});

test("une erreur de chargement affiche l'état d'erreur puis la nouvelle tentative repasse en chargement", () => {
  const failed = employeesReducer(initialEmployeesState, {
    type: "load/error",
    message: "Service indisponible.",
  });
  assert.equal(failed.status, "error");
  assert.equal(failed.error, "Service indisponible.");

  const retrying = employeesReducer(failed, { type: "load/start" });
  assert.equal(retrying.status, "loading");
  assert.equal(retrying.error, null);

  const loaded = employeesReducer(retrying, {
    type: "load/success",
    employees: [employee()],
  });
  assert.equal(loaded.status, "ready");
  assert.equal(loaded.employees.length, 1);
});

test("une erreur pendant une actualisation conserve la liste et expose l'erreur", () => {
  const loaded = ready([employee()]);
  const refreshing = employeesReducer(loaded, { type: "load/start" });
  assert.equal(refreshing.status, "ready");
  assert.equal(refreshing.refreshing, true);

  const failed = employeesReducer(refreshing, {
    type: "load/error",
    message: "Actualisation impossible.",
  });
  assert.equal(failed.status, "ready");
  assert.equal(failed.refreshing, false);
  assert.equal(failed.error, "Actualisation impossible.");
  assert.equal(failed.employees.length, 1);
});

// --- Formulaire ------------------------------------------------------------

test("création : le mot de passe initial est obligatoire et le rôle est limité à Manager ou Agent", () => {
  const errors = validateEmployeeForm(
    { ...EMPTY_EMPLOYEE_FORM, username: "agent.deux", email: "a@b.dz" },
    "create",
  );

  assert.ok(errors.password);
  assert.equal(hasFieldErrors(errors), true);
  assert.equal(errors.username, undefined);
  assert.equal(errors.email, undefined);

  const withoutUsername = validateEmployeeForm(
    { ...EMPTY_EMPLOYEE_FORM, email: "a@b.dz", password: "Str0ng!Passw0rd" },
    "create",
  );
  assert.ok(withoutUsername.username);

  const wrongRole = validateEmployeeForm(
    {
      ...EMPTY_EMPLOYEE_FORM,
      username: "agent.deux",
      email: "a@b.dz",
      role: "admin",
      password: "Str0ng!Passw0rd",
    },
    "create",
  );
  assert.ok(wrongRole.role);
});

test("création : un formulaire complet et valide ne produit aucune erreur", () => {
  const errors = validateEmployeeForm(
    {
      username: "agent.deux",
      firstName: "Nour",
      lastName: "Haddad",
      email: "nour@example.dz",
      role: "agent",
      password: "Str0ng!Passw0rd",
    },
    "create",
  );

  assert.deepEqual(errors, {});
  assert.equal(hasFieldErrors(errors), false);
});

test("modification : le mot de passe et le nom d'utilisateur ne sont pas exigés", () => {
  const errors = validateEmployeeForm(
    {
      username: "",
      firstName: "Nour",
      lastName: "Haddad",
      email: "nour@example.dz",
      role: "manager",
      password: "",
    },
    "edit",
  );

  assert.deepEqual(errors, {});

  const withoutEmail = validateEmployeeForm(
    { ...EMPTY_EMPLOYEE_FORM, username: "agent.one" },
    "edit",
  );
  assert.ok(withoutEmail.email);
  assert.equal(withoutEmail.password, undefined);
});

test("le payload de création contient le mot de passe initial et aucun champ d'appartenance", () => {
  const payload = buildCreatePayload({
    username: "  agent.deux ",
    firstName: " Nour ",
    lastName: " Haddad ",
    email: " nour@example.dz ",
    role: "agent",
    password: " Str0ng!Passw0rd ",
  });

  assert.deepEqual(payload, {
    username: "agent.deux",
    email: "nour@example.dz",
    first_name: "Nour",
    last_name: "Haddad",
    role: "agent",
    password: " Str0ng!Passw0rd ",
  });
  assert.deepEqual(Object.keys(payload).sort(), [
    "email",
    "first_name",
    "last_name",
    "password",
    "role",
    "username",
  ]);
});

test("le payload de modification n'envoie ni mot de passe, ni nom d'utilisateur, ni statut", () => {
  const payload = buildUpdatePayload({
    username: "agent.one",
    firstName: " Nour ",
    lastName: " Haddad ",
    email: " nour@example.dz ",
    role: "manager",
    password: "Str0ng!Passw0rd",
  });

  assert.deepEqual(payload, {
    email: "nour@example.dz",
    first_name: "Nour",
    last_name: "Haddad",
    role: "manager",
  });
  assert.equal("password" in payload, false);
  assert.equal("username" in payload, false);
  assert.equal("is_active" in payload, false);
  assert.equal("agency" in payload, false);
});

test("le formulaire d'édition ne pré-remplit jamais de mot de passe", () => {
  const form = formFromEmployee(employee({ username: "agent.one" }));

  assert.equal(form.username, "agent.one");
  assert.equal(form.firstName, "Amine");
  assert.equal(form.password, "");
});

test("les options de rôle ajoutent l'administrateur uniquement pour un compte déjà administrateur", () => {
  assert.deepEqual(
    roleOptionsFor(EMPTY_EMPLOYEE_FORM).map((option) => option.value),
    ["manager", "agent"],
  );
  assert.deepEqual(
    roleOptionsFor({ ...EMPTY_EMPLOYEE_FORM, role: "admin" }).map(
      (option) => option.value,
    ),
    ["manager", "agent", "admin"],
  );
});

// --- Soumission : erreurs, succès, doublons --------------------------------

test("les erreurs de champ renvoyées par le backend sont conservées", () => {
  const started = employeesReducer(ready([]), { type: "submit/start" });
  const failed = employeesReducer(started, {
    type: "submit/error",
    message: "Certaines informations sont invalides.",
    fields: {
      password: ["Ce mot de passe est trop commun."],
      username: ["Un utilisateur avec ce nom existe déjà."],
    },
  });

  assert.equal(failed.submitting, false);
  assert.equal(failed.submitError, "Certaines informations sont invalides.");
  assert.deepEqual(failed.fieldErrors, {
    password: ["Ce mot de passe est trop commun."],
    username: ["Un utilisateur avec ce nom existe déjà."],
  });
});

test("création réussie : la ligne créée est ajoutée et le message de succès affiché", () => {
  const started = employeesReducer(ready([]), { type: "submit/start" });
  const created = employee({
    id: "22222222-2222-4222-8222-222222222222",
    username: "agent.deux",
  });
  const done = employeesReducer(started, {
    type: "submit/success",
    employee: created,
    notice: "Employé créé avec succès.",
  });

  assert.equal(done.submitting, false);
  assert.equal(done.submitError, null);
  assert.deepEqual(done.fieldErrors, {});
  assert.equal(done.notice, "Employé créé avec succès.");
  assert.deepEqual(done.employees, [created]);
  assert.equal("password" in done.employees[0], false);
});

test("modification réussie : la ligne existante est remplacée par la réponse du backend", () => {
  const original = employee();
  const started = employeesReducer(ready([original]), {
    type: "submit/start",
  });
  const updated = {
    ...original,
    firstName: "Nour",
    email: "nour@example.dz",
    role: "manager",
  };
  const done = employeesReducer(started, {
    type: "submit/success",
    employee: updated,
    notice: "Employé modifié avec succès.",
  });

  assert.equal(done.employees.length, 1);
  assert.deepEqual(done.employees[0], updated);
  assert.equal(done.notice, "Employé modifié avec succès.");
});

test("une seconde soumission est ignorée tant que la première est en vol", () => {
  const started = employeesReducer(ready([]), { type: "submit/start" });
  assert.equal(started.submitting, true);

  const duplicate = employeesReducer(started, { type: "submit/start" });
  assert.equal(duplicate, started);
});

// --- Activation / désactivation -------------------------------------------

test("activation et désactivation appliquent la réponse du backend et bloquent les doublons", () => {
  const initial = ready([employee({ isActive: true })]);
  const started = employeesReducer(initial, {
    type: "toggle/start",
    id: initial.employees[0].id,
  });

  assert.equal(started.pendingToggleId, initial.employees[0].id);

  const duplicate = employeesReducer(started, {
    type: "toggle/start",
    id: "autre-id",
  });
  assert.equal(duplicate, started);

  const deactivated = employeesReducer(started, {
    type: "toggle/success",
    employee: { ...initial.employees[0], isActive: false },
    notice: "Employé désactivé.",
  });

  assert.equal(deactivated.pendingToggleId, null);
  assert.equal(deactivated.employees[0].isActive, false);
  assert.equal(deactivated.notice, "Employé désactivé.");
  assert.equal(
    toEmployeeRows(deactivated.employees, SELF_ID, "all")[0].statusLabel,
    "Inactif",
  );

  const reactivated = employeesReducer(deactivated, {
    type: "toggle/start",
    id: deactivated.employees[0].id,
  });
  const done = employeesReducer(reactivated, {
    type: "toggle/success",
    employee: { ...deactivated.employees[0], isActive: true },
    notice: "Employé activé.",
  });
  assert.equal(done.employees[0].isActive, true);
  assert.equal(done.notice, "Employé activé.");
});

test("un échec de changement de statut libère le bouton et affiche l'erreur", () => {
  const initial = ready([employee()]);
  const started = employeesReducer(initial, {
    type: "toggle/start",
    id: initial.employees[0].id,
  });
  const failed = employeesReducer(started, {
    type: "toggle/error",
    message: "Vous ne pouvez pas désactiver votre propre compte.",
  });

  assert.equal(failed.pendingToggleId, null);
  assert.equal(
    failed.actionError,
    "Vous ne pouvez pas désactiver votre propre compte.",
  );
  assert.equal(failed.employees[0].isActive, true);
});

test("les notifications et erreurs d'action peuvent être acquittées", () => {
  const withNotice = { ...ready([]), notice: "Employé activé." };
  assert.equal(
    employeesReducer(withNotice, { type: "notice/clear" }).notice,
    null,
  );

  const withError = { ...ready([]), actionError: "Erreur." };
  assert.equal(
    employeesReducer(withError, { type: "action-error/clear" }).actionError,
    null,
  );
});

// --- Mapping des erreurs API ----------------------------------------------

test("une ApiError du BFF conserve son message et ses erreurs par champ", () => {
  const result = toApiError(
    new ApiError(400, "Certaines informations sont invalides.", {
      password: ["Ce mot de passe est trop court."],
    }),
    "Échec.",
  );

  assert.equal(result.message, "Certaines informations sont invalides.");
  assert.deepEqual(result.fields, {
    password: ["Ce mot de passe est trop court."],
  });
});

test("une erreur inattendue retombe sur le message générique", () => {
  const result = toApiError(new Error("réseau"), "Échec de l'opération.");

  assert.equal(result.message, "Échec de l'opération.");
  assert.deepEqual(result.fields, {});
});
