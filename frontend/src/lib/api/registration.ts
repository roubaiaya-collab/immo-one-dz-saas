import { bffRequest } from "./bff-client";

export interface RegistrationForm {
  agencyName: string;
  agencyEmail: string;
  agencyPhone: string;
  agencyAddress: string;
  adminUsername: string;
  adminEmail: string;
  adminPassword: string;
  confirmPassword: string;
}

export type RegistrationField = keyof RegistrationForm;

export type RegistrationErrors = Partial<
  Record<RegistrationField, string>
>;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const FIELD_MAP: Record<string, RegistrationField> = {
  agency_name: "agencyName",
  agency_email: "agencyEmail",
  agency_phone: "agencyPhone",
  agency_address: "agencyAddress",
  admin_username: "adminUsername",
  admin_email: "adminEmail",
  admin_password: "adminPassword",
};

/**
 * Les validateurs de mot de passe Django répondent en anglais par défaut.
 * On traduit uniquement ces messages connus pour garder une interface
 * entièrement française ; tout autre message est affiché tel quel.
 */
const PASSWORD_MESSAGES_FR: Record<string, string> = {
  "This password is too short. It must contain at least 8 characters.":
    "Le mot de passe doit contenir au moins 8 caractères.",
  "This password is too common.": "Ce mot de passe est trop courant.",
  "This password is entirely numeric.":
    "Le mot de passe ne peut pas être uniquement numérique.",
  "The password is too similar to the username.":
    "Le mot de passe est trop proche du nom d'utilisateur.",
  "The password is too similar to the email.":
    "Le mot de passe est trop proche de l'adresse e-mail.",
  "The password is too similar to the first name.":
    "Le mot de passe est trop proche du prénom.",
  "The password is too similar to the last name.":
    "Le mot de passe est trop proche du nom.",
};

export function emptyRegistrationForm(): RegistrationForm {
  return {
    agencyName: "",
    agencyEmail: "",
    agencyPhone: "",
    agencyAddress: "",
    adminUsername: "",
    adminEmail: "",
    adminPassword: "",
    confirmPassword: "",
  };
}

export function validateRegistrationForm(
  form: RegistrationForm,
): RegistrationErrors {
  const errors: RegistrationErrors = {};

  if (!form.agencyName.trim()) {
    errors.agencyName = "Le nom de l'agence est obligatoire.";
  } else if (form.agencyName.trim().length > 150) {
    errors.agencyName = "150 caractères maximum.";
  }

  if (!form.adminUsername.trim()) {
    errors.adminUsername = "Le nom d'utilisateur est obligatoire.";
  } else if (form.adminUsername.trim().length > 150) {
    errors.adminUsername = "150 caractères maximum.";
  }

  if (!form.adminEmail.trim()) {
    errors.adminEmail = "L'adresse e-mail est obligatoire.";
  } else if (!EMAIL_PATTERN.test(form.adminEmail.trim())) {
    errors.adminEmail = "Saisissez une adresse e-mail valide.";
  }

  if (form.agencyEmail.trim() && !EMAIL_PATTERN.test(form.agencyEmail.trim())) {
    errors.agencyEmail = "Saisissez une adresse e-mail valide.";
  }

  if (!form.adminPassword) {
    errors.adminPassword = "Le mot de passe est obligatoire.";
  } else if (form.adminPassword.length < 8) {
    errors.adminPassword = "Le mot de passe doit contenir au moins 8 caractères.";
  }

  if (!form.confirmPassword) {
    errors.confirmPassword = "Confirmez le mot de passe.";
  } else if (form.confirmPassword !== form.adminPassword) {
    errors.confirmPassword = "Les deux mots de passe ne correspondent pas.";
  }

  if (form.agencyAddress.trim().length > 255) {
    errors.agencyAddress = "255 caractères maximum.";
  }
  if (form.agencyPhone.trim().length > 30) {
    errors.agencyPhone = "30 caractères maximum.";
  }

  return errors;
}

export function mapRegistrationFieldErrors(
  fields: Record<string, string[]>,
): RegistrationErrors {
  const errors: RegistrationErrors = {};

  for (const [field, messages] of Object.entries(fields)) {
    const key = FIELD_MAP[field];
    const message = messages.find((item) => item.trim() !== "");

    if (!key || !message) continue;

    errors[key] =
      key === "adminPassword"
        ? (PASSWORD_MESSAGES_FR[message] ?? message)
        : message;
  }

  return errors;
}

export interface RegisteredAgency {
  id: string;
  name: string;
  status: string;
}

/** Envoie la demande au BFF. Aucun jeton ni session n'est créé. */
export async function submitAgencyRegistration(
  form: RegistrationForm,
): Promise<RegisteredAgency> {
  const data = await bffRequest<{ agency: RegisteredAgency }>(
    "/api/auth/register",
    {
      method: "POST",
      body: JSON.stringify({
        agency_name: form.agencyName.trim(),
        agency_email: form.agencyEmail.trim(),
        agency_phone: form.agencyPhone.trim(),
        agency_address: form.agencyAddress.trim(),
        admin_username: form.adminUsername.trim(),
        admin_email: form.adminEmail.trim(),
        admin_password: form.adminPassword,
      }),
    },
  );

  return data.agency;
}
