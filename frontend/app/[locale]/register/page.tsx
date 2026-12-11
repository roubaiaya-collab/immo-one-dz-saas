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
  { name: 'Starter', price: 'DZD 4,900', limits: { fr: '5 agents · 500 biens', en: '5 agents · 500 properties', ar: '5 وكلاء · 500 عقار' } },
  { name: 'Pro', price: 'DZD 14,900', limits: { fr: '30 agents · 5 000 biens', en: '30 agents · 5,000 properties', ar: '30 وكيل · 5,000 عقار' } },
  { name: 'Enterprise', price: 'DZD 39,900', limits: { fr: 'Agents illimités · Biens illimités', en: 'Unlimited agents · Unlimited properties', ar: 'وكلاء غير محدودين · عقارات غير محدودة' } },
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

  const inputBase = 'mt-2 w-full rounded-xl border bg-white/90 px-4 py-3 text-sm text-brand outline-none transition placeholder:text-muted/50 focus:border-accent focus:ring-2 focus:ring-accent/20';
  const labelBase = 'block text-sm font-medium text-brand';

  return (
    <main className="min-h-screen bg-brand px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="mb-6 flex items-center justify-between gap-4">
          <Link href="/" className="inline-flex items-center gap-3 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent">
            <Image src={landingAssets.logo} alt={t('landing.meta.title')} width={44} height={44} className="h-11 w-11 object-contain" />
            <span className="text-base font-semibold tracking-wide text-white">IMMO ONE <span className="text-accent">DZ</span></span>
          </Link>
          <LangSwitcher />
        </div>

        <div className="grid overflow-hidden rounded-[2rem] border border-white/10 bg-surface shadow-2xl shadow-black/20 lg:grid-cols-[0.95fr_1.05fr]">
          <div className="relative hidden min-h-[720px] flex-col justify-between overflow-hidden bg-brand p-10 text-white lg:flex">
            <Image src={landingAssets.villa} alt="" fill priority className="object-cover object-center opacity-45" sizes="45vw" />
            <div className="absolute inset-0 bg-gradient-to-br from-brand-ink/92 via-brand/84 to-brand-soft/70" />
            <div className="absolute inset-0 landing-hero-grid opacity-50" />
            <div className="relative">
              <p className="text-xs font-bold uppercase tracking-[0.24em] text-accent-light">{t('register.title')}</p>
              <h1 className="mt-5 max-w-md text-4xl font-semibold leading-[1.12] tracking-[-0.03em]">{t('register.subtitle')}</h1>
              <div className="mt-10 space-y-4">
                {PLAN_OPTIONS.map((p) => (
                  <div key={p.name} className={`rounded-2xl border px-5 py-4 ${form.plan === p.name ? 'border-accent/60 bg-white/12' : 'border-white/12 bg-white/5'}`}>
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-white">{p.name}</p>
                        <p className="mt-1 text-xs text-white/70">{p.limits[locale] ?? p.limits.en}</p>
                      </div>
                      <p className="text-sm font-semibold text-accent-light">{p.price}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="relative rounded-2xl border border-white/12 bg-white/8 p-5 text-sm text-white/80">
              <p className="font-medium text-white">{t('register.pendingNote')}</p>
            </div>
          </div>

          <div className="p-6 sm:p-8 lg:p-10">
            {done ? (
              <div className="mx-auto max-w-xl py-6">
                <div className="inline-flex items-center gap-2 rounded-full border border-accent/25 bg-accent-soft px-4 py-2 text-[0.7rem] font-bold uppercase tracking-[0.2em] text-accent-ink">
                  <LandingIcon name="check" size={16} />
                  {t('register.pending.eyebrow')}
                </div>
                <h2 className="mt-6 text-3xl font-semibold tracking-[-0.03em] text-brand">{t('register.pending.heading')}</h2>
                <p className="mt-4 text-base leading-relaxed text-muted">{t('register.pending.body')}</p>
                <div className="mt-6 rounded-2xl border border-line bg-surface-card p-5">
                  <p className="text-sm font-semibold text-brand">{t('register.pending.whatNext')}</p>
                  <ul className="mt-4 space-y-3 text-sm text-muted">
                    {[t('register.pending.step1'), t('register.pending.step2'), t('register.pending.step3')].map((step) => (
                      <li key={step} className="flex items-start gap-3">
                        <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-accent-soft text-accent-ink">
                          <LandingIcon name="check" size={12} />
                        </span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <p className="mt-5 text-sm text-muted">{t('register.pending.delay')}</p>
                <p className="mt-2 text-sm text-muted">{t('register.pending.contact')}</p>
                <div className="mt-8 flex flex-wrap gap-3">
                  <Link href="/login" className="inline-flex min-h-11 items-center justify-center rounded-full bg-brand px-6 py-3 text-sm font-semibold text-white transition hover:bg-brand-soft">
                    {t('register.pending.backToLogin')}
                  </Link>
                  <Link href="/" className="inline-flex min-h-11 items-center justify-center rounded-full border border-line px-6 py-3 text-sm font-semibold text-brand transition hover:bg-surface-card">
                    {t('nav.backToHome')}
                  </Link>
                </div>
                <p className="mt-6 text-xs text-muted">{t('register.pending.safeClose')}</p>
              </div>
            ) : (
              <>
                <div className="max-w-xl">
                  <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent-ink">IMMO ONE DZ</p>
                  <h2 className="mt-3 text-3xl font-semibold tracking-[-0.03em] text-brand">{t('register.title')}</h2>
                  <p className="mt-3 text-sm leading-relaxed text-muted sm:text-base">{t('register.subtitle')}</p>
                </div>

                <form onSubmit={handleSubmit} className="mt-8 space-y-7">
                  <div>
                    <p className="text-sm font-semibold text-brand">{t('register.agencySection')}</p>
                    <div className="mt-4 grid gap-4 sm:grid-cols-2">
                      <label className={labelBase}>
                        {t('register.agencyName')}
                        <input className={`${inputBase} ${fieldErrors.agencyName ? 'border-danger/40' : 'border-line'}`} value={form.agencyName} onChange={(e) => set('agencyName', e.target.value)} />
                        {fieldErrors.agencyName ? <span className="mt-1 block text-xs text-danger">{fieldErrors.agencyName}</span> : null}
                      </label>
                      <label className={labelBase}>
                        {t('register.city')}
                        <input className={`${inputBase} ${fieldErrors.city ? 'border-danger/40' : 'border-line'}`} value={form.city} onChange={(e) => set('city', e.target.value)} />
                        {fieldErrors.city ? <span className="mt-1 block text-xs text-danger">{fieldErrors.city}</span> : null}
                      </label>
                      <label className={labelBase}>
                        {t('register.agencyEmail')}
                        <input type="email" className={`${inputBase} ${fieldErrors.agencyEmail ? 'border-danger/40' : 'border-line'}`} value={form.agencyEmail} onChange={(e) => set('agencyEmail', e.target.value)} placeholder="agence@exemple.dz" />
                        <span className="mt-1 block text-xs text-muted">{t('register.agencyEmailHint')}</span>
                        {fieldErrors.agencyEmail ? <span className="mt-1 block text-xs text-danger">{fieldErrors.agencyEmail}</span> : null}
                      </label>
                      <label className={labelBase}>
                        {t('register.phone')}
                        <input className={`${inputBase} ${fieldErrors.phone ? 'border-danger/40' : 'border-line'}`} value={form.phone} onChange={(e) => set('phone', e.target.value)} placeholder="0550 00 00 00" />
                        {fieldErrors.phone ? <span className="mt-1 block text-xs text-danger">{fieldErrors.phone}</span> : null}
                      </label>
                      <label className={`${labelBase} sm:col-span-2`}>
                        {t('register.address')}
                        <input className={`${inputBase} border-line`} value={form.address} onChange={(e) => set('address', e.target.value)} />
                      </label>
                    </div>
                  </div>

                  <div>
                    <p className="text-sm font-semibold text-brand">{t('register.adminSection')}</p>
                    <div className="mt-4 grid gap-4 sm:grid-cols-2">
                      <label className={labelBase}>
                        {t('register.adminName')}
                        <input className={`${inputBase} ${fieldErrors.adminName ? 'border-danger/40' : 'border-line'}`} value={form.adminName} onChange={(e) => set('adminName', e.target.value)} />
                        {fieldErrors.adminName ? <span className="mt-1 block text-xs text-danger">{fieldErrors.adminName}</span> : null}
                      </label>
                      <label className={labelBase}>
                        {t('register.adminEmail')}
                        <input type="email" className={`${inputBase} ${fieldErrors.adminEmail ? 'border-danger/40' : 'border-line'}`} value={form.adminEmail} onChange={(e) => set('adminEmail', e.target.value)} placeholder="admin@agence.dz" />
                        <span className="mt-1 block text-xs text-muted">{t('register.adminEmailHint')}</span>
                        {fieldErrors.adminEmail ? <span className="mt-1 block text-xs text-danger">{fieldErrors.adminEmail}</span> : null}
                      </label>
                      <label className={labelBase}>
                        {t('register.password')}
                        <input type="password" className={`${inputBase} ${fieldErrors.password ? 'border-danger/40' : 'border-line'}`} value={form.password} onChange={(e) => set('password', e.target.value)} />
                        <span className="mt-1 block text-xs text-muted">{t('register.passwordHint')}</span>
                        {fieldErrors.password ? <span className="mt-1 block text-xs text-danger">{fieldErrors.password}</span> : null}
                      </label>
                      <label className={labelBase}>
                        {t('register.confirmPassword')}
                        <input type="password" className={`${inputBase} ${fieldErrors.confirmPassword ? 'border-danger/40' : 'border-line'}`} value={form.confirmPassword} onChange={(e) => set('confirmPassword', e.target.value)} />
                        {fieldErrors.confirmPassword ? <span className="mt-1 block text-xs text-danger">{fieldErrors.confirmPassword}</span> : null}
                      </label>
                    </div>
                  </div>

                  <div>
                    <p className="text-sm font-semibold text-brand">{t('register.planSection')}</p>
                    <p className="mt-1 text-xs text-muted">{t('register.planHint')}</p>
                    <div className="mt-4 grid gap-3 sm:grid-cols-3">
                      {PLAN_OPTIONS.map((p) => {
                        const selected = form.plan === p.name;
                        return (
                          <button
                            key={p.name}
                            type="button"
                            onClick={() => set('plan', p.name)}
                            className={`rounded-2xl border p-4 text-left transition ${selected ? 'border-accent bg-accent-soft/40 shadow-sm' : 'border-line bg-white hover:border-accent/40'}`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <span className="text-sm font-semibold text-brand">{p.name}</span>
                              <span className={`mt-0.5 grid h-5 w-5 place-items-center rounded-full border ${selected ? 'border-accent bg-accent text-brand' : 'border-line bg-white'}`}>
                                {selected ? <LandingIcon name="check" size={12} /> : null}
                              </span>
                            </div>
                            <p className="mt-2 text-sm font-medium text-brand">{p.price}</p>
                            <p className="mt-1 text-xs leading-relaxed text-muted">{p.limits[locale] ?? p.limits.en}</p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {error ? <p className="rounded-xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger">{error}</p> : null}

                  <div className="flex flex-col gap-4 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-sm text-muted">
                      {t('register.haveAccount')}{' '}
                      <Link href="/login" className="font-medium text-brand underline decoration-accent/50 underline-offset-4 hover:text-accent-ink">
                        {t('register.loginLink')}
                      </Link>
                    </p>
                    <button
                      type="submit"
                      disabled={loading}
                      className="inline-flex min-h-11 items-center justify-center rounded-full bg-brand px-7 py-3 text-sm font-semibold text-white transition hover:bg-brand-soft disabled:cursor-not-allowed disabled:opacity-70"
                    >
                      {loading ? t('register.submitting') : t('register.submit')}
                    </button>
                  </div>

                  <p className="text-xs leading-relaxed text-muted">{t('register.pendingNote')}</p>
                </form>
              </>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<main className="min-h-screen bg-brand" />}>
      <RegisterPageContent />
    </Suspense>
  );
}
