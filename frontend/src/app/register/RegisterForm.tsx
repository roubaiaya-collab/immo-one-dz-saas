"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  UserRound,
} from "lucide-react";

import { apiErrorMessage, apiFieldErrors } from "@/lib/api/bff-client";
import {
  emptyRegistrationForm,
  mapRegistrationFieldErrors,
  submitAgencyRegistration,
  validateRegistrationForm,
  type RegistrationErrors,
  type RegistrationField,
  type RegistrationForm as RegistrationFormValues,
} from "@/lib/api/registration";

const inputClass =
  "h-11 w-full rounded-xl border border-[#DDE2EA] bg-white px-3 text-sm text-[#142D56] outline-none transition placeholder:text-[#A3ACBB] focus:border-[#B58A3D] focus:ring-2 focus:ring-[#B58A3D]/20";

function Field({
  id,
  label,
  error,
  required,
  hint,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  required?: boolean;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label
        htmlFor={id}
        className="mb-1.5 block text-sm font-semibold text-[#142D56]"
      >
        {label}
        {required && (
          <span className="ms-1 text-[#B58A3D]" aria-hidden>
            *
          </span>
        )}
      </label>

      {children}

      {hint && !error && (
        <p className="mt-1 text-xs text-[#8A94A6]">{hint}</p>
      )}

      {error && (
        <p className="mt-1 text-xs text-red-600" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export default function RegisterForm() {
  const [form, setForm] = useState<RegistrationFormValues>(
    emptyRegistrationForm,
  );
  const [errors, setErrors] = useState<RegistrationErrors>({});
  const [serverError, setServerError] = useState("");
  const [pending, setPending] = useState(false);
  const [registeredName, setRegisteredName] = useState<string | null>(null);

  function update(field: RegistrationField, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;

    const validation = validateRegistrationForm(form);
    if (Object.keys(validation).length > 0) {
      setErrors(validation);
      setServerError("");
      return;
    }

    setPending(true);
    setErrors({});
    setServerError("");

    try {
      const agency = await submitAgencyRegistration(form);
      setRegisteredName(agency.name);
    } catch (error) {
      const fieldErrors = mapRegistrationFieldErrors(
        apiFieldErrors(error),
      );

      if (Object.keys(fieldErrors).length > 0) {
        setErrors(fieldErrors);
      }

      setServerError(
        apiErrorMessage(
          error,
          "L'inscription a échoué. Vérifiez vos informations et réessayez.",
        ),
      );
    } finally {
      setPending(false);
    }
  }

  if (registeredName) {
    return (
      <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#F7F7ED] px-4 py-10">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-32 -top-32 h-[420px] w-[420px] rounded-full bg-[#142D56]/5"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-40 -left-32 h-[360px] w-[360px] rounded-full bg-[#B58A3D]/10"
        />

        <div className="relative w-full max-w-[520px]">
          <div className="mb-6 text-center">
            <p className="text-[27px] font-black tracking-tight text-[#142D56]">
              IMMO ONE DZ
            </p>
            <p className="mt-1 text-sm text-[#66748A]">
              Plateforme de gestion immobilière
            </p>
          </div>

          <div className="rounded-2xl border border-[#E5E2D9] bg-white p-7 text-center shadow-[0_18px_50px_rgba(20,45,86,0.12)] sm:p-9">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-green-50 text-green-600">
              <CheckCircle2 size={30} />
            </div>

            <h1 className="mt-5 text-[22px] font-bold text-[#142D56]">
              Demande envoyée
            </h1>

            <p className="mt-3 text-sm leading-relaxed text-[#5F6D85]">
              La demande d&apos;inscription de{" "}
              <strong className="text-[#142D56]">{registeredName}</strong> a
              bien été reçue.
            </p>

            <div className="mt-5 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-left text-sm text-amber-800">
              <Clock size={18} className="mt-0.5 shrink-0" />
              <p>
                L&apos;agence est <strong>en attente d&apos;approbation</strong>{" "}
                par le super administrateur. Elle n&apos;est pas encore active :
                la connexion sera possible une fois la demande approuvée.
              </p>
            </div>

            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:justify-center">
              <Link
                href="/login"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#142D56] px-5 text-sm font-semibold text-white transition hover:bg-[#0F2344]"
              >
                Aller à la connexion
                <ArrowRight size={16} />
              </Link>

              <Link
                href="/"
                className="inline-flex h-11 items-center justify-center rounded-xl border border-[#DDE2EA] px-5 text-sm font-semibold text-[#142D56] transition hover:bg-[#F7F7ED]"
              >
                Retour à l&apos;accueil
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#F7F7ED] px-4 py-10">
      <div
        aria-hidden
        className="pointer-events-none absolute -right-32 -top-32 h-[420px] w-[420px] rounded-full bg-[#142D56]/5"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-40 -left-32 h-[360px] w-[360px] rounded-full bg-[#B58A3D]/10"
      />

      <div className="relative w-full max-w-[640px]">
        <div className="mb-6 text-center">
          <p className="text-[27px] font-black tracking-tight text-[#142D56]">
            IMMO ONE DZ
          </p>
          <p className="mt-1 text-sm text-[#66748A]">
            Plateforme de gestion immobilière
          </p>
        </div>

        <div className="rounded-2xl border border-[#E5E2D9] bg-white p-6 shadow-[0_18px_50px_rgba(20,45,86,0.12)] sm:p-8">
          <h1 className="text-[22px] font-bold text-[#142D56]">
            Créer un espace agence
          </h1>
          <p className="mt-1 text-sm text-[#66748A]">
            Présentez votre agence et créez le compte de son administrateur.
          </p>

          <div className="mt-5 flex items-start gap-3 rounded-xl border border-[#E8E2D2] bg-[#FBF8F0] px-4 py-3 text-sm text-[#6B5A36]">
            <Clock size={18} className="mt-0.5 shrink-0 text-[#B58A3D]" />
            <p>
              La demande est transmise au super administrateur. L&apos;agence
              reste <strong>en attente</strong> jusqu&apos;à son approbation.
            </p>
          </div>

          <form className="mt-6 space-y-6" onSubmit={handleSubmit} noValidate>
            <section>
              <div className="mb-4 flex items-center gap-2 border-b border-[#EEF0F4] pb-2">
                <Building2 size={17} className="text-[#B58A3D]" />
                <h2 className="text-sm font-bold uppercase tracking-wide text-[#142D56]">
                  Agence
                </h2>
              </div>

              <div className="space-y-4">
                <Field
                  id="agencyName"
                  label="Nom de l'agence"
                  required
                  error={errors.agencyName}
                >
                  <input
                    id="agencyName"
                    name="agencyName"
                    autoFocus
                    autoComplete="organization"
                    value={form.agencyName}
                    onChange={(event) =>
                      update("agencyName", event.target.value)
                    }
                    placeholder="Agence immobilière El Bina"
                    maxLength={150}
                    aria-invalid={errors.agencyName ? true : undefined}
                    className={inputClass}
                  />
                </Field>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field
                    id="agencyEmail"
                    label="E-mail de l'agence"
                    error={errors.agencyEmail}
                  >
                    <input
                      id="agencyEmail"
                      name="agencyEmail"
                      type="email"
                      inputMode="email"
                      dir="ltr"
                      autoComplete="email"
                      value={form.agencyEmail}
                      onChange={(event) =>
                        update("agencyEmail", event.target.value)
                      }
                      placeholder="contact@agence.dz"
                      aria-invalid={
                        errors.agencyEmail ? true : undefined
                      }
                      className={inputClass}
                    />
                  </Field>

                  <Field
                    id="agencyPhone"
                    label="Téléphone de l'agence"
                    error={errors.agencyPhone}
                  >
                    <input
                      id="agencyPhone"
                      name="agencyPhone"
                      type="tel"
                      dir="ltr"
                      autoComplete="tel"
                      value={form.agencyPhone}
                      onChange={(event) =>
                        update("agencyPhone", event.target.value)
                      }
                      placeholder="0550 00 00 00"
                      maxLength={30}
                      aria-invalid={
                        errors.agencyPhone ? true : undefined
                      }
                      className={inputClass}
                    />
                  </Field>
                </div>

                <Field
                  id="agencyAddress"
                  label="Adresse de l'agence"
                  error={errors.agencyAddress}
                >
                  <input
                    id="agencyAddress"
                    name="agencyAddress"
                    autoComplete="street-address"
                    value={form.agencyAddress}
                    onChange={(event) =>
                      update("agencyAddress", event.target.value)
                    }
                    placeholder="12 rue Didouche Mourad, Alger"
                    maxLength={255}
                    aria-invalid={
                      errors.agencyAddress ? true : undefined
                    }
                    className={inputClass}
                  />
                </Field>
              </div>
            </section>

            <section>
              <div className="mb-4 flex items-center gap-2 border-b border-[#EEF0F4] pb-2">
                <UserRound size={17} className="text-[#B58A3D]" />
                <h2 className="text-sm font-bold uppercase tracking-wide text-[#142D56]">
                  Compte administrateur
                </h2>
              </div>

              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field
                    id="adminUsername"
                    label="Nom d'utilisateur"
                    required
                    error={errors.adminUsername}
                  >
                    <input
                      id="adminUsername"
                      name="adminUsername"
                      autoComplete="username"
                      value={form.adminUsername}
                      onChange={(event) =>
                        update("adminUsername", event.target.value)
                      }
                      placeholder="admin_agence"
                      maxLength={150}
                      aria-invalid={
                        errors.adminUsername ? true : undefined
                      }
                      className={inputClass}
                    />
                  </Field>

                  <Field
                    id="adminEmail"
                    label="Adresse e-mail"
                    required
                    error={errors.adminEmail}
                  >
                    <input
                      id="adminEmail"
                      name="adminEmail"
                      type="email"
                      inputMode="email"
                      dir="ltr"
                      autoComplete="email"
                      value={form.adminEmail}
                      onChange={(event) =>
                        update("adminEmail", event.target.value)
                      }
                      placeholder="admin@agence.dz"
                      aria-invalid={
                        errors.adminEmail ? true : undefined
                      }
                      className={inputClass}
                    />
                  </Field>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field
                    id="adminPassword"
                    label="Mot de passe"
                    required
                    hint="8 caractères minimum."
                    error={errors.adminPassword}
                  >
                    <input
                      id="adminPassword"
                      name="adminPassword"
                      type="password"
                      dir="ltr"
                      autoComplete="new-password"
                      value={form.adminPassword}
                      onChange={(event) =>
                        update("adminPassword", event.target.value)
                      }
                      aria-invalid={
                        errors.adminPassword ? true : undefined
                      }
                      className={inputClass}
                    />
                  </Field>

                  <Field
                    id="confirmPassword"
                    label="Confirmer le mot de passe"
                    required
                    error={errors.confirmPassword}
                  >
                    <input
                      id="confirmPassword"
                      name="confirmPassword"
                      type="password"
                      dir="ltr"
                      autoComplete="new-password"
                      value={form.confirmPassword}
                      onChange={(event) =>
                        update("confirmPassword", event.target.value)
                      }
                      aria-invalid={
                        errors.confirmPassword ? true : undefined
                      }
                      className={inputClass}
                    />
                  </Field>
                </div>
              </div>
            </section>

            {serverError && (
              <p
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                {serverError}
              </p>
            )}

            <button
              type="submit"
              disabled={pending}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#142D56] text-sm font-semibold text-white transition hover:bg-[#0F2344] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {pending ? (
                <>
                  <span
                    aria-hidden
                    className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white"
                  />
                  Envoi de la demande...
                </>
              ) : (
                <>
                  Envoyer la demande
                  <ArrowRight size={17} />
                </>
              )}
            </button>
          </form>
        </div>

        <p className="mt-4 text-center text-[11px] leading-relaxed text-[#8A94A6]">
          L&apos;agence sera créée en attente d&apos;approbation. Aucun accès
          n&apos;est accordé avant la validation par le super administrateur.
        </p>

        <div className="mt-3 flex items-center justify-center gap-4 text-center">
          <Link
            href="/login"
            className="rounded text-xs font-medium text-[#66748A] transition hover:text-[#142D56] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58A3D]"
          >
            Déjà inscrit ? Se connecter
          </Link>

          <Link
            href="/"
            className="rounded text-xs font-medium text-[#66748A] transition hover:text-[#142D56] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58A3D]"
          >
            Retour à l&apos;accueil
          </Link>
        </div>
      </div>
    </div>
  );
}
