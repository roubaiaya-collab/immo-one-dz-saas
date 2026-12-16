import assert from "node:assert/strict";
import { test } from "node:test";

import {
  IdentityError,
  IdentityValidationError,
  type AgencyRegistrationPayload,
  type IdentityAgency,
} from "@/lib/auth/identity";
import {
  emptyRegistrationForm,
  mapRegistrationFieldErrors,
  validateRegistrationForm,
  type RegistrationForm,
} from "@/lib/api/registration";
import {
  handleAgencyRegistration,
  toRegistrationPayload,
  type RegistrationDependencies,
} from "@/lib/server/registration";

const BODY = {
  agency_name: "Agence Nouvelle",
  agency_address: "1 rue des Oliviers, Alger",
  agency_phone: "0551 11 11 11",
  agency_email: "contact@agence-nouvelle.dz",
  admin_username: "nouvelle_admin",
  admin_email: "nouvelle.admin@test.dz",
  admin_password: "MotDePasse2026!",
};

const CREATED: IdentityAgency = {
  id: "22222222-2222-4222-8222-222222222222",
  name: "Agence Nouvelle",
  address: "1 rue des Oliviers, Alger",
  phone: "0551 11 11 11",
  email: "contact@agence-nouvelle.dz",
  status: "pending",
  created_at: "2026-12-16T10:00:00Z",
};

function request(body: unknown, contentType = "application/json"): Request {
  return new Request("http://localhost/api/auth/register", {
    method: "POST",
    headers: { "content-type": contentType },
    body: JSON.stringify(body),
  });
}

function makeDeps(options: { failure?: Error; payloads?: AgencyRegistrationPayload[] } = {}) {
  const payloads = options.payloads ?? [];
  const deps: RegistrationDependencies = {
    register: async (payload) => {
      payloads.push(payload);
      if (options.failure) throw options.failure;
      return CREATED;
    },
  };
  return { deps, payloads };
}

test("inscription : le payload est limité aux champs publics connus", () => {
  const payload = toRegistrationPayload({
    ...BODY,
    agency_name: "  Agence Nouvelle  ",
    role: "super_admin",
    status: "active",
    is_staff: true,
    is_superuser: true,
    agency: "22222222-2222-4222-8222-222222222222",
  });

  assert.deepEqual(payload, BODY);
  assert.equal("role" in payload, false);
  assert.equal("status" in payload, false);
  assert.equal("is_staff" in payload, false);
});

test("inscription : une demande valide crée une agence en attente sans session", async () => {
  const { deps, payloads } = makeDeps();

  const response = await handleAgencyRegistration({
    request: request(BODY),
    deps,
  });
  const body = (await response.json()) as {
    agency: { id: string; name: string; status: string };
  };

  assert.equal(response.status, 201);
  assert.equal(body.agency.status, "pending");
  assert.equal(body.agency.name, "Agence Nouvelle");
  assert.equal(body.agency.id, CREATED.id);
  assert.equal("access" in body, false);
  assert.equal("refresh" in body, false);
  assert.equal("user" in body, false);
  assert.equal(response.headers.get("set-cookie"), null);
  assert.deepEqual(payloads, [BODY]);
});

test("inscription : les champs privilégiés envoyés par le navigateur sont ignorés", async () => {
  const { deps, payloads } = makeDeps();

  const response = await handleAgencyRegistration({
    request: request({
      ...BODY,
      role: "super_admin",
      status: "active",
      is_staff: true,
    }),
    deps,
  });

  assert.equal(response.status, 201);
  assert.deepEqual(payloads, [BODY]);
  assert.equal("role" in payloads[0], false);
  assert.equal("status" in payloads[0], false);
});

test("inscription : les champs requis et formats sont refusés avant tout appel", async () => {
  const { deps, payloads } = makeDeps();

  const missing = await handleAgencyRegistration({
    request: request({ agency_name: "Sans compte" }),
    deps,
  });
  const missingBody = (await missing.json()) as {
    fields: Record<string, string[]>;
  };
  assert.equal(missing.status, 400);
  assert.ok(missingBody.fields.admin_username);
  assert.ok(missingBody.fields.admin_email);
  assert.ok(missingBody.fields.admin_password);

  const invalid = await handleAgencyRegistration({
    request: request({ ...BODY, admin_email: "pas-un-email" }),
    deps,
  });
  assert.equal(invalid.status, 400);
  assert.equal(payloads.length, 0);
});

test("inscription : les erreurs d'unicité d'Identity sont conservées", async () => {
  const { deps } = makeDeps({
    failure: new IdentityValidationError("Informations invalides.", {
      admin_username: ["Ce nom d'utilisateur existe déjà."],
    }),
  });

  const response = await handleAgencyRegistration({
    request: request(BODY),
    deps,
  });
  const body = (await response.json()) as {
    fields: Record<string, string[]>;
  };

  assert.equal(response.status, 400);
  assert.deepEqual(body.fields.admin_username, [
    "Ce nom d'utilisateur existe déjà.",
  ]);
});

test("inscription : une panne Identity renvoie 503", async () => {
  const { deps } = makeDeps({
    failure: new IdentityError("Identity indisponible.", 503),
  });

  const response = await handleAgencyRegistration({
    request: request(BODY),
    deps,
  });

  assert.equal(response.status, 503);
});

test("inscription : la validation du formulaire couvre les cas essentiels", () => {
  const base = emptyRegistrationForm();

  assert.ok(validateRegistrationForm(base).agencyName);
  assert.ok(validateRegistrationForm(base).adminEmail);
  assert.ok(validateRegistrationForm(base).adminPassword);

  const form: RegistrationForm = {
    ...base,
    agencyName: "Agence",
    adminUsername: "admin",
    adminEmail: "admin@agence.dz",
    adminPassword: "MotDePasse2026!",
    confirmPassword: "MotDePasse2026!",
  };

  assert.deepEqual(validateRegistrationForm(form), {});

  assert.equal(
    validateRegistrationForm({ ...form, adminEmail: "invalide" }).adminEmail,
    "Saisissez une adresse e-mail valide.",
  );
  assert.equal(
    validateRegistrationForm({
      ...form,
      confirmPassword: "AutreMotDePasse2026!",
    }).confirmPassword,
    "Les deux mots de passe ne correspondent pas.",
  );

  assert.deepEqual(
    mapRegistrationFieldErrors({
      admin_username: ["Ce nom d'utilisateur existe déjà."],
      inconnu: ["ignoré"],
    }),
    { adminUsername: "Ce nom d'utilisateur existe déjà." },
  );

  assert.deepEqual(
    mapRegistrationFieldErrors({
      admin_password: [
        "This password is too common.",
        "This password is entirely numeric.",
      ],
    }),
    { adminPassword: "Ce mot de passe est trop courant." },
  );

  assert.deepEqual(
    mapRegistrationFieldErrors({
      admin_password: ["Message inconnu du validateur."],
    }),
    { adminPassword: "Message inconnu du validateur." },
  );
});
