"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail } from "lucide-react";

import { canAccessPath, homeForRole, type UserRole } from "@/lib/auth/roles";
import { getDirection, type Language } from "@/lib/i18n/language";

import { localizeLoginError } from "./auth-errors";
import { getLoginMessages } from "./messages";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface LoginResponse {
  user?: { role?: UserRole };
  error?: string;
}

export default function LoginForm({
  nextPath,
  initialLanguage,
}: {
  nextPath: string | null;
  initialLanguage: Language;
}) {
  const router = useRouter();
  const messages = getLoginMessages(initialLanguage);
  const direction = getDirection(initialLanguage);
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;

    const email = identifier.trim();

    if (!email || !password) {
      setError(messages.requiredError);
      return;
    }
    if (!EMAIL_PATTERN.test(email)) {
      setError(messages.invalidEmailError);
      return;
    }

    setPending(true);
    setError(null);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: email, password }),
      });

      let payload: LoginResponse = {};
      try {
        payload = (await response.json()) as LoginResponse;
      } catch {
        payload = {};
      }

      if (!response.ok) {
        setError(
          localizeLoginError(
            payload.error ?? messages.authError,
            initialLanguage,
          ),
        );
        setPending(false);
        return;
      }

      const role = payload.user?.role;
      const target =
        nextPath && role && canAccessPath(role, nextPath)
          ? nextPath
          : homeForRole(role ?? "");

      router.replace(target);
      router.refresh();
    } catch {
      setError(messages.networkError);
      setPending(false);
    }
  }

  return (
    <div
      lang={initialLanguage}
      dir={direction}
      className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#F7F7ED] px-4 py-10"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute -right-32 -top-32 h-[420px] w-[420px] rounded-full bg-[#142D56]/5"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-40 -left-32 h-[360px] w-[360px] rounded-full bg-[#B58A3D]/10"
      />

      <div className="relative w-full max-w-[430px]">
        <div className="mb-6 text-center">
          <p className="text-[27px] font-black tracking-tight text-[#142D56]">
            IMMO ONE DZ
          </p>
          <p className="mt-1 text-sm text-[#66748A]">
            {messages.tagline}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E5E2D9] bg-white p-6 shadow-[0_18px_50px_rgba(20,45,86,0.12)] sm:p-8">
          <h1 className="text-[22px] font-bold text-[#142D56]">
            {messages.title}
          </h1>
          <p className="mt-1 text-sm text-[#66748A]">
            {messages.subtitle}
          </p>

          <form className="mt-6 space-y-4" onSubmit={handleSubmit} noValidate>
            <div>
              <label
                htmlFor="identifier"
                className="mb-1.5 block text-sm font-semibold text-[#142D56]"
              >
                {messages.emailLabel}
              </label>
              <div className="relative">
                <Mail
                  size={17}
                  className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 text-[#8A94A6]"
                />
                <input
                  id="identifier"
                  name="identifier"
                  type="email"
                  autoComplete="username"
                  autoFocus
                  inputMode="email"
                  spellCheck={false}
                  placeholder={messages.emailPlaceholder}
                  value={identifier}
                  onChange={(event) => setIdentifier(event.target.value)}
                  aria-invalid={error ? true : undefined}
                  dir="ltr"
                  className="h-11 w-full rounded-xl border border-[#DDE2EA] bg-white ps-10 pe-3 text-sm text-[#142D56] outline-none transition placeholder:text-[#A3ACBB] focus:border-[#B58A3D] focus:ring-2 focus:ring-[#B58A3D]/20"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="password"
                className="mb-1.5 block text-sm font-semibold text-[#142D56]"
              >
                {messages.passwordLabel}
              </label>
              <div className="relative">
                <LockKeyhole
                  size={17}
                  className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 text-[#8A94A6]"
                />
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder={messages.passwordPlaceholder}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  aria-invalid={error ? true : undefined}
                  dir="ltr"
                  className="h-11 w-full rounded-xl border border-[#DDE2EA] bg-white ps-10 pe-11 text-sm text-[#142D56] outline-none transition placeholder:text-[#A3ACBB] focus:border-[#B58A3D] focus:ring-2 focus:ring-[#B58A3D]/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={
                    showPassword
                      ? messages.hidePassword
                      : messages.showPassword
                  }
                  className="absolute end-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[#66748A] transition hover:bg-[#F2F4F7]"
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>

            {error && (
              <p
                role="alert"
                dir="auto"
                className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
              >
                {error}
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
                  {messages.submitting}
                </>
              ) : (
                <>
                  {messages.submit}
                  <ArrowRight size={17} className="rtl:-scale-x-100" />
                </>
              )}
            </button>
          </form>
        </div>

        <p className="mt-4 text-center text-[11px] leading-relaxed text-[#8A94A6]">
          {messages.footnote}
        </p>

        <div className="mt-3 text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded text-xs font-medium text-[#66748A] transition hover:text-[#142D56] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58A3D]"
          >
            <span aria-hidden className="rtl:rotate-180">←</span>
            {messages.backHome}
          </Link>
        </div>
      </div>
    </div>
  );
}
