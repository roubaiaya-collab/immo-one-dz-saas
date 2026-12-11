'use client';

import { useState, type FormEvent } from 'react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { Link, useRouter } from '@/i18n/navigation';
import { login } from '@/lib/api/auth';
import { USE_MOCKS } from '@/lib/api/client';
import { setSession, homeFor } from '@/lib/auth/session';
import { landingAssets } from '@/lib/landing/config';
import { useErrorMessage } from '@/lib/i18n/useErrorMessage';
import LangSwitcher from '@/components/layout/LangSwitcher';
import { LandingIcon } from '@/components/landing/LandingIcon';

const DEMO_EMAILS = ['superadmin@immo.dz'];

export default function LoginPage() {
  const t = useTranslations();
  const heroT = useTranslations('landing.hero');
  const router = useRouter();
  const errorMessage = useErrorMessage();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const result = await login(email, password);
      setSession(result);
      router.replace(homeFor(result.user.role));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  function fillDemo(demoEmail: string) {
    setEmail(demoEmail);
    setPassword('demo1234');
    setError(null);
  }

  return (
    <div className="min-h-screen bg-surface">
      <header className="border-b border-brand/10 bg-surface/90">
        <div className="mx-auto flex min-h-20 w-full max-w-[80rem] items-center justify-between gap-4 px-5 sm:px-8 lg:px-10">
          <Link href="/" aria-label={`IMMO ONE DZ — ${t('nav.accueil')}`} className="rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent">
            <Image
              src={landingAssets.logo}
              alt="IMMO ONE DZ"
              width={240}
              height={135}
              priority
              className="h-11 w-auto object-contain sm:h-14"
            />
          </Link>
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="hidden items-center gap-1.5 rounded-full px-3 py-2 text-sm font-medium text-brand/75 transition-colors hover:bg-white/60 hover:text-brand sm:inline-flex"
            >
              <span aria-hidden="true">←</span>
              {t('nav.accueil')}
            </Link>
            <div className="rounded-full bg-brand p-1">
              <LangSwitcher />
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[80rem] px-5 py-8 sm:px-8 sm:py-12 lg:px-10">
        <div className="mx-auto grid w-full max-w-5xl overflow-hidden rounded-[1.7rem] border border-line bg-white shadow-2xl shadow-brand/10 sm:rounded-[2rem] lg:grid-cols-[0.95fr_1.05fr]">
          <section className="relative hidden min-h-[38rem] overflow-hidden bg-brand lg:block">
            <Image
              src={landingAssets.villa}
              alt={heroT('imageAlt')}
              fill
              priority
              sizes="(min-width: 1024px) 45vw, 100vw"
              className="object-cover"
            />
            <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-brand via-brand/55 to-brand/10" />
            <div className="relative flex h-full flex-col justify-between p-8 text-white xl:p-10">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-accent-light">IMMO ONE DZ</p>
                <p className="mt-3 max-w-sm text-sm leading-relaxed text-white/70">{t('auth.brandTagline')}</p>
              </div>

              <div>
                <p className="max-w-md text-2xl font-semibold leading-snug tracking-[-0.02em] xl:text-3xl">
                  {t('auth.brandHeadline')}
                </p>
                <ul className="mt-6 space-y-3 text-sm text-white/80">
                  {[t('auth.brandPoint1'), t('auth.brandPoint2'), t('auth.brandPoint3')].map((item) => (
                    <li key={item} className="flex items-center gap-3">
                      <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-accent text-brand">
                        <LandingIcon name="check" size={12} />
                      </span>
                      {item}
                    </li>
                  ))}
                </ul>
              </div>

              <p className="text-xs text-white/55">{t('auth.copyright', { year: new Date().getFullYear() })}</p>
            </div>
          </section>

          <section className="p-6 sm:p-9 lg:p-10">
            <div className="mb-8 lg:hidden">
              <Link href="/" className="inline-flex items-center gap-1.5 rounded-full text-sm font-medium text-brand/75 hover:text-brand">
                <span aria-hidden="true">←</span>
                {t('nav.accueil')}
              </Link>
            </div>

            <p className="text-xs font-bold uppercase tracking-[0.18em] text-accent-ink">IMMO ONE DZ</p>
            <h1 className="mt-3 text-2xl font-semibold tracking-[-0.02em] text-brand sm:text-3xl">{t('auth.title')}</h1>
            <p className="mt-2 text-sm leading-relaxed text-muted">{t('auth.subtitle')}</p>

            <form onSubmit={onSubmit} className="mt-8 space-y-5" noValidate>
              <label className="block text-sm font-medium text-brand">
                {t('auth.email')}
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  aria-invalid={error ? true : undefined}
                  className="mt-1.5 min-h-11 w-full rounded-xl border border-line bg-surface/40 px-3.5 py-2.5 text-base text-brand outline-none transition-colors placeholder:text-muted/60 focus:border-brand focus:bg-white focus:ring-4 focus:ring-brand/10"
                />
              </label>

              <label className="block text-sm font-medium text-brand">
                {t('auth.password')}
                <span className="relative mt-1.5 block">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    aria-invalid={error ? true : undefined}
                    className="min-h-11 w-full rounded-xl border border-line bg-surface/40 px-3.5 py-2.5 pe-16 text-base text-brand outline-none transition-colors focus:border-brand focus:bg-white focus:ring-4 focus:ring-brand/10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    className="absolute inset-y-1 end-1 my-0.5 rounded-lg px-2.5 text-xs font-semibold text-muted transition-colors hover:bg-surface-2 hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                    aria-label={showPassword ? t('auth.hidePassword') : t('auth.showPassword')}
                  >
                    {showPassword ? t('auth.hidePassword') : t('auth.showPassword')}
                  </button>
                </span>
              </label>

              {error && (
                <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-brand px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-brand-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? t('auth.submitting') : t('auth.submit')}
              </button>
            </form>

            <p className="mt-6 text-sm text-muted">
              <Link href="/register" className="font-medium text-brand underline decoration-accent/50 underline-offset-4 hover:text-accent-ink">
                {t('landing.header.createSpace')}
              </Link>
            </p>

            {USE_MOCKS && (
              <div className="mt-7 rounded-2xl border border-dashed border-line bg-surface/60 p-4">
                <p className="text-xs font-semibold text-brand">{t('auth.demoTitle')}</p>
                <p className="mt-0.5 text-xs text-muted">{t('auth.demoHint')}</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {DEMO_EMAILS.map((demoEmail) => (
                    <button
                      key={demoEmail}
                      type="button"
                      onClick={() => fillDemo(demoEmail)}
                      className="rounded-full border border-line bg-white px-2.5 py-1.5 text-[0.7rem] font-medium text-brand transition-colors hover:border-brand hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                    >
                      {t('auth.demoSuper')}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
