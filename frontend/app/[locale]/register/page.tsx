'use client';

import { Suspense, useMemo, useState, type FormEvent } from 'react';
import Image from 'next/image';
import { useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { registerAgency } from '@/lib/api/registration';
import { landingAssets } from '@/lib/landing/config';
import { useErrorMessage } from '@/lib/i18n/useErrorMessage';
import LangSwitcher from '@/components/layout/LangSwitcher';
import { LandingIcon } from '@/components/landing/LandingIcon';

const PLAN_OPTIONS = [
  { name: 'Starter', price: '4 900 DZD', period: { fr: '/mois', en: '/month', ar: '/شهر' }, limits: { fr: '5 agents · 500 biens', en: '5 agents · 500 properties', ar: '5 وكلاء · 500 عقار' } },
  { name: 'Pro', price: '14 900 DZD', period: { fr: '/mois', en: '/month', ar: '/شهر' }, limits: { fr: '30 agents · 5 000 biens', en: '30 agents · 5,000 properties', ar: '30 وكيل · 5,000 عقار' } },
  { name: 'Enterprise', price: '39 900 DZD', period: { fr: '/mois', en: '/month', ar: '/شهر' }, limits: { fr: 'Agents illimités · Biens illimités', en: 'Unlimited agents · Unlimited properties', ar: 'وكلاء غير محدودين · عقارات غير محدودة' } },
] as const;

type PlanName = (typeof PLAN_OPTIONS)[number]['name'];

function normalizePlan(value: string | null): PlanName {
  const found = PLAN_OPTIONS.find((p) => p.name.toLowerCase() === (value ?? '').toLowerCase());
  return found?.name ?? 'Pro';
}

function RegisterPageContent() {
  const t = useTranslations();
  const locale = (useLocale() as 'fr' | 'en' | 'ar');
  const searchParams = useSearchParams();
  const errorMessage = useErrorMessage();
  const initialPlan = useMemo(() => normalizePlan(searchParams.get('plan')), [searchParams]);

  const [form, setForm] = useState({
    agencyName: '',
    agencyEmail: '',
    phone: '',
    city: '',
    address: '',
    adminName: '',
    adminEmail: '',
    password: '',
    confirmPassword: '',
    plan: initialPlan as PlanName,
  });
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  function set<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  function validate() {
    const e: Record<string, string> = {};
    if (!form.agencyName.trim()) e.agencyName = t('register.validation.agencyName');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.agencyEmail.trim())) e.agencyEmail = t('register.validation.email');
    if (!form.phone.trim() || form.phone.trim().length < 7) e.phone = t('register.validation.phone');
    if (!form.city.trim()) e.city = t('register.validation.city');
    if (!form.adminName.trim()) e.adminName = t('register.validation.adminName');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.adminEmail.trim())) e.adminEmail = t('register.validation.email');
    if (form.password.length < 8) e.password = t('register.validation.password');
    if (!form.confirmPassword) e.confirmPassword = t('register.validation.confirm');
    if (form.password && form.confirmPassword && form.password !== form.confirmPassword) e.confirmPassword = t('register.validation.passwordMismatch');
    setFieldErrors(e);
    return Object.keys(e).length === 0;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!validate()) return;
    setLoading(true);
    try {
      await registerAgency({
        agency_name: form.agencyName.trim(),
        agency_email: form.agencyEmail.trim(),
        phone: form.phone.trim(),
        city: form.city.trim(),
        address: form.address.trim() || undefined,
        manager_name: form.adminName.trim(),
        admin_email: form.adminEmail.trim(),
        plan_name: form.plan,
      });
      setDone(true);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  const input =
    'mt-2 min-h-12 w-full rounded-2xl border bg-white/90 px-4 py-3 text-sm text-brand outline-none transition duration-200 placeholder:text-muted/40 focus:border-accent/70 focus:bg-white focus:ring-4 focus:ring-accent/10';
  const label = 'block text-[0.82rem] font-semibold text-brand';

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#F7F5EF]">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="absolute -top-24 right-[-6rem] h-72 w-72 rounded-full bg-accent/10 blur-3xl" />
        <div className="absolute left-[-8rem] top-1/3 h-96 w-96 rounded-full bg-brand/[0.06] blur-3xl" />
      </div>

      <header className="relative z-10">
        <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-5 py-5 sm:px-8">
          <Link href="/" className="inline-flex items-center gap-3 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent">
            <Image src={landingAssets.logo} alt={t('landing.meta.title')} width={44} height={44} className="h-10 w-10 object-contain sm:h-11 sm:w-11" priority />
            <div className="leading-none">
              <p className="text-[1.05rem] font-semibold tracking-[0.01em] text-brand">
                IMMO ONE <span className="text-accent-ink">DZ</span>
              </p>
              <p className="mt-1 text-[0.6rem] font-medium uppercase tracking-[0.2em] text-muted">{t('auth.brandTagline')}</p>
            </div>
          </Link>
          <div className="flex items-center gap-3">
            <Link href="/login" className="hidden rounded-full px-4 py-2 text-sm font-medium text-muted transition hover:bg-white/70 hover:text-brand sm:inline-flex">
              {t('register.loginLink')}
            </Link>
            <LangSwitcher />
          </div>
        </div>
      </header>

      <div className="relative z-10 mx-auto w-full max-w-7xl px-5 pb-10 pt-2 sm:px-8 sm:pb-14 lg:pb-16">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,0.88fr)_minmax(0,1.12fr)] lg:gap-8 lg:items-start">
          <aside className="overflow-hidden rounded-[2rem] bg-brand p-7 text-white shadow-[0_30px_80px_-30px_rgba(20,43,82,0.55)] sm:p-9">
            <div className="relative">
              <div aria-hidden="true" className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-accent/15 blur-2xl" />
              <p className="inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/[0.06] px-3.5 py-1.5 text-[0.66rem] font-bold uppercase tracking-[0.2em] text-accent-light">
                <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
                {t('register.planSection')}
              </p>
              <h1 className="mt-6 max-w-md text-[2rem] font-semibold leading-[1.12] tracking-[-0.035em] sm:text-[2.5rem]">
                {t('register.title')}
              </h1>
              <p className="mt-4 max-w-md text-sm leading-7 text-white/72 sm:text-[0.98rem]">
                {t('register.subtitle')}
              </p>
            </div>

            <div className="mt-9 space-y-3">
              {PLAN_OPTIONS.map((p) => {
                const selected = form.plan === p.name;
                return (
                  <button
                    key={p.name}
                    type="button"
                    onClick={() => set('plan', p.name)}
                    className={`group w-full rounded-[1.25rem] border px-5 py-4 text-left transition duration-200 ${
                      selected
                        ? 'border-accent/50 bg-white/[0.11] shadow-[inset_0_0_0_1px_rgba(212,176,106,0.14)]'
                        : 'border-white/10 bg-white/[0.03] hover:border-white/20 hover:bg-white/[0.06]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2.5">
                          <span className="text-[0.95rem] font-semibold text-white">{p.name}</span>
                          {selected ? (
                            <span className="grid h-5 w-5 place-items-center rounded-full bg-accent text-brand">
                              <LandingIcon name="check" size={12} />
                            </span>
                          ) : (
                            <span className="h-5 w-5 rounded-full border border-white/20" aria-hidden="true" />
                          )}
                        </div>
                        <p className="mt-2 text-xs leading-relaxed text-white/62">{p.limits[locale] ?? p.limits.en}</p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-sm font-semibold tracking-[-0.01em] text-white">{p.price}</p>
                        <p className="mt-0.5 text-[0.67rem] text-white/50">{p.period[locale] ?? p.period.en}</p>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="mt-8 rounded-[1.25rem] border border-white/10 bg-white/[0.04] p-5">
              <div className="flex items-start gap-3.5">
                <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-full bg-accent/15 text-accent-light">
                  <LandingIcon name="check" size={16} />
                </span>
                <div>
                  <p className="text-sm font-medium text-white/92">{t('register.pendingNote')}</p>
                </div>
              </div>
            </div>
          </aside>

          <section className="rounded-[2rem] border border-white/80 bg-white/90 p-6 shadow-[0_24px_70px_-34px_rgba(20,43,82,0.28)] backdrop-blur-sm sm:p-8 lg:p-10">
            {done ? (
              <div className="mx-auto max-w-xl py-4 sm:py-8">
                <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-accent-soft text-accent-ink ring-1 ring-accent/15">
                  <LandingIcon name="check" size={24} />
                </div>
                <p className="mt-6 text-[0.68rem] font-bold uppercase tracking-[0.2em] text-accent-ink">{t('register.pending.eyebrow')}</p>
                <h2 className="mt-3 text-3xl font-semibold tracking-[-0.035em] text-brand sm:text-[2rem]">{t('register.pending.heading')}</h2>
                <p className="mt-4 max-w-lg text-[0.98rem] leading-7 text-muted">{t('register.pending.body')}</p>

                <div className="mt-8 rounded-[1.5rem] border border-line bg-[#FBFAF7] p-6">
                  <p className="text-sm font-semibold text-brand">{t('register.pending.whatNext')}</p>
                  <ol className="mt-5 space-y-4">
                    {[t('register.pending.step1'), t('register.pending.step2'), t('register.pending.step3')].map((step, index) => (
                      <li key={step} className="flex items-start gap-3.5 text-sm leading-6 text-muted">
                        <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand text-[0.68rem] font-bold text-white">
                          {index + 1}
                        </span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>
                </div>

                <p className="mt-5 text-sm leading-6 text-muted">{t('register.pending.delay')}</p>

                <div className="mt-8 flex flex-wrap gap-3">
                  <Link href="/login" className="inline-flex min-h-11 items-center justify-center rounded-full bg-brand px-6 py-3 text-sm font-semibold text-white transition hover:bg-brand-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
                    {t('register.pending.backToLogin')}
                  </Link>
                  <Link href="/" className="inline-flex min-h-11 items-center justify-center rounded-full border border-line bg-white px-6 py-3 text-sm font-semibold text-brand transition hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
                    {t('nav.backToHome')}
                  </Link>
                </div>
              </div>
            ) : (
              <>
                <div className="max-w-2xl">
                  <p className="text-[0.68rem] font-bold uppercase tracking-[0.2em] text-accent-ink">IMMO ONE DZ</p>
                  <h2 className="mt-3 text-[1.8rem] font-semibold tracking-[-0.035em] text-brand sm:text-[2.15rem]">
                    {t('landing.header.createSpace')}
                  </h2>
                  <p className="mt-3 max-w-xl text-sm leading-7 text-muted sm:text-[0.98rem]">
                    {t('register.subtitle')}
                  </p>
                </div>

                <form onSubmit={handleSubmit} className="mt-8 space-y-8" noValidate>
                  <div>
                    <div className="mb-5 flex items-center gap-3">
                      <span className="grid h-8 w-8 place-items-center rounded-full bg-brand text-[0.72rem] font-bold text-white">1</span>
                      <div>
                        <p className="text-sm font-semibold text-brand">{t('register.agencySection')}</p>
                        <p className="text-xs text-muted">{t('register.agencyEmailHint')}</p>
                      </div>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <label className={label}>
                        {t('register.agencyName')}
                        <input className={`${input} ${fieldErrors.agencyName ? 'border-danger/40 bg-danger/[0.02]' : 'border-line'}`} value={form.agencyName} onChange={(e) => set('agencyName', e.target.value)} placeholder="Atlas Immobilier" />
                        {fieldErrors.agencyName ? <span className="mt-1.5 block text-xs text-danger">{fieldErrors.agencyName}</span> : null}
                      </label>
                      <label className={label}>
                        {t('register.city')}
                        <input className={`${input} ${fieldErrors.city ? 'border-danger/40 bg-danger/[0.02]' : 'border-line'}`} value={form.city} onChange={(e) => set('city', e.target.value)} placeholder="Alger" />
                        {fieldErrors.city ? <span className="mt-1.5 block text-xs text-danger">{fieldErrors.city}</span> : null}
                      </label>
                      <label className={label}>
                        {t('register.agencyEmail')}
                        <input type="email" className={`${input} ${fieldErrors.agencyEmail ? 'border-danger/40 bg-danger/[0.02]' : 'border-line'}`} value={form.agencyEmail} onChange={(e) => set('agencyEmail', e.target.value)} placeholder="agence@exemple.dz" autoComplete="email" />
                        {fieldErrors.agencyEmail ? <span className="mt-1.5 block text-xs text-danger">{fieldErrors.agencyEmail}</span> : null}
                      </label>
                      <label className={label}>
                        {t('register.phone')}
                        <input className={`${input} ${fieldErrors.phone ? 'border-danger/40 bg-danger/[0.02]' : 'border-line'}`} value={form.phone} onChange={(e) => set('phone', e.target.value)} placeholder="0550 00 00 00" autoComplete="tel" />
                        {fieldErrors.phone ? <span className="mt-1.5 block text-xs text-danger">{fieldErrors.phone}</span> : null}
                      </label>
                      <label className={`${label} sm:col-span-2`}>
                        {t('register.address')}
                        <input className={`${input} border-line`} value={form.address} onChange={(e) => set('address', e.target.value)} placeholder="Rue, commune, wilaya" autoComplete="street-address" />
                      </label>
                    </div>
                  </div>

                  <div className="border-t border-line/80 pt-8">
                    <div className="mb-5 flex items-center gap-3">
                      <span className="grid h-8 w-8 place-items-center rounded-full bg-brand text-[0.72rem] font-bold text-white">2</span>
                      <div>
                        <p className="text-sm font-semibold text-brand">{t('register.adminSection')}</p>
                        <p className="text-xs text-muted">{t('register.adminEmailHint')}</p>
                      </div>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <label className={label}>
                        {t('register.adminName')}
                        <input className={`${input} ${fieldErrors.adminName ? 'border-danger/40 bg-danger/[0.02]' : 'border-line'}`} value={form.adminName} onChange={(e) => set('adminName', e.target.value)} placeholder="Nom Prénom" autoComplete="name" />
                        {fieldErrors.adminName ? <span className="mt-1.5 block text-xs text-danger">{fieldErrors.adminName}</span> : null}
                      </label>
                      <label className={label}>
                        {t('register.adminEmail')}
                        <input type="email" className={`${input} ${fieldErrors.adminEmail ? 'border-danger/40 bg-danger/[0.02]' : 'border-line'}`} value={form.adminEmail} onChange={(e) => set('adminEmail', e.target.value)} placeholder="admin@agence.dz" autoComplete="username" />
                        {fieldErrors.adminEmail ? <span className="mt-1.5 block text-xs text-danger">{fieldErrors.adminEmail}</span> : null}
                      </label>
                      <label className={label}>
                        {t('register.password')}
                        <input type="password" className={`${input} ${fieldErrors.password ? 'border-danger/40 bg-danger/[0.02]' : 'border-line'}`} value={form.password} onChange={(e) => set('password', e.target.value)} autoComplete="new-password" />
                        <span className="mt-1.5 block text-xs text-muted">{t('register.passwordHint')}</span>
                        {fieldErrors.password ? <span className="mt-1 block text-xs text-danger">{fieldErrors.password}</span> : null}
                      </label>
                      <label className={label}>
                        {t('register.confirmPassword')}
                        <input type="password" className={`${input} ${fieldErrors.confirmPassword ? 'border-danger/40 bg-danger/[0.02]' : 'border-line'}`} value={form.confirmPassword} onChange={(e) => set('confirmPassword', e.target.value)} autoComplete="new-password" />
                        {fieldErrors.confirmPassword ? <span className="mt-1.5 block text-xs text-danger">{fieldErrors.confirmPassword}</span> : null}
                      </label>
                    </div>
                  </div>

                  {error ? <p className="rounded-2xl border border-danger/20 bg-danger/[0.04] px-4 py-3 text-sm text-danger" role="alert">{error}</p> : null}

                  <div className="flex flex-col gap-5 border-t border-line/80 pt-6 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-sm text-muted">
                      {t('register.haveAccount')}{' '}
                      <Link href="/login" className="font-semibold text-brand underline decoration-accent/50 underline-offset-4 transition hover:text-accent-ink">
                        {t('register.loginLink')}
                      </Link>
                    </p>
                    <button
                      type="submit"
                      disabled={loading}
                      className="inline-flex min-h-12 items-center justify-center rounded-full bg-brand px-8 py-3 text-sm font-semibold text-white shadow-[0_14px_30px_-16px_rgba(20,43,82,0.55)] transition duration-200 hover:-translate-y-0.5 hover:bg-brand-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:translate-y-0 disabled:opacity-70"
                    >
                      {loading ? t('register.submitting') : t('register.submit')}
                    </button>
                  </div>
                </form>
              </>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<main className="min-h-screen bg-[#F7F5EF]" />}>
      <RegisterPageContent />
    </Suspense>
  );
}
