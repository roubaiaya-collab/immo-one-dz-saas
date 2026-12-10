'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { ADMIN_CAPABILITIES } from '@/lib/api/admin';
import { cn } from '@/lib/utils';
import { Notice } from '@/components/ui/Notice';
import { AdminIcon } from './AdminIcon';
import { AdminPageHeader } from './AdminPageHeader';
import { AdminPanel } from './AdminPanel';
import { AdminField, AdminInput, AdminSelect, AdminToggle } from './AdminFields';

const STORAGE_KEY = 'immo.admin.settings.v1';

type Settings = {
  general: {
    platformName: string;
    contactEmail: string;
    supportPhone: string;
    currency: string;
    timezone: string;
    language: string;
  };
  notifications: {
    newAgency: boolean;
    subscriptionExpiry: boolean;
    weeklyReport: boolean;
    systemAlerts: boolean;
    expiryDays: string;
  };
  security: {
    sessionTimeout: string;
    minPassword: string;
    require2fa: boolean;
    rotationDays: string;
  };
  billing: {
    invoicePrefix: string;
    taxRate: string;
    paymentTerms: string;
    billingEmail: string;
    autoRenew: boolean;
  };
};

type SectionKey = keyof Settings;

const DEFAULTS: Settings = {
  general: {
    platformName: 'IMMO ONE DZ',
    contactEmail: 'contact@immo.dz',
    supportPhone: '+213 21 00 00 00',
    currency: 'DZD',
    timezone: 'Africa/Algiers',
    language: 'fr',
  },
  notifications: {
    newAgency: true,
    subscriptionExpiry: true,
    weeklyReport: false,
    systemAlerts: true,
    expiryDays: '14',
  },
  security: {
    sessionTimeout: '60',
    minPassword: '8',
    require2fa: false,
    rotationDays: '90',
  },
  billing: {
    invoicePrefix: 'INV',
    taxRate: '19',
    paymentTerms: '30',
    billingEmail: 'facturation@immo.dz',
    autoRenew: true,
  },
};

function merge(base: Settings, value: unknown): Settings {
  if (!value || typeof value !== 'object') return base;
  const source = value as Partial<Settings>;
  return {
    general: { ...base.general, ...(source.general ?? {}) },
    notifications: { ...base.notifications, ...(source.notifications ?? {}) },
    security: { ...base.security, ...(source.security ?? {}) },
    billing: { ...base.billing, ...(source.billing ?? {}) },
  };
}

function loadSettings(): Settings {
  if (typeof window === 'undefined') return DEFAULTS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULTS;
    return merge(DEFAULTS, JSON.parse(raw));
  } catch {
    return DEFAULTS;
  }
}

const SECTIONS: Array<{ key: SectionKey; icon: Parameters<typeof AdminIcon>[0]['name'] }> = [
  { key: 'general', icon: 'settings' },
  { key: 'notifications', icon: 'bell' },
  { key: 'security', icon: 'shield' },
  { key: 'billing', icon: 'wallet' },
];

export default function SettingsView() {
  const t = useTranslations('admin');

  const [settings, setSettings] = useState<Settings>(DEFAULTS);
  const [saved, setSaved] = useState<Settings>(DEFAULTS);
  const [openSections, setOpenSections] = useState<SectionKey[]>(['general']);
  const [errors, setErrors] = useState<Partial<Record<SectionKey, Record<string, string>>>>({});
  const [savedSection, setSavedSection] = useState<SectionKey | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const loaded = loadSettings();
    // Hydration from localStorage can only happen after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage hydration
    setSettings(loaded);
    setSaved(loaded);
    setHydrated(true);
  }, []);

  function toggleSection(key: SectionKey) {
    setOpenSections((current) =>
      current.includes(key) ? current.filter((item) => item !== key) : [...current, key],
    );
  }

  function patch<K extends SectionKey>(key: K, value: Partial<Settings[K]>) {
    setSettings((current) => ({ ...current, [key]: { ...current[key], ...value } }));
    setSavedSection(null);
  }

  function validate(key: SectionKey): Record<string, string> {
    const next: Record<string, string> = {};
    if (key === 'general') {
      if (!settings.general.platformName.trim()) next.platformName = t('validation.required');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(settings.general.contactEmail.trim())) next.contactEmail = t('validation.email');
    }
    if (key === 'notifications') {
      const days = Number(settings.notifications.expiryDays);
      if (!Number.isInteger(days) || days < 1 || days > 90) next.expiryDays = t('validation.days');
    }
    if (key === 'security') {
      const timeout = Number(settings.security.sessionTimeout);
      if (!Number.isInteger(timeout) || timeout < 5 || timeout > 240) next.sessionTimeout = t('validation.timeout');
      const min = Number(settings.security.minPassword);
      if (!Number.isInteger(min) || min < 6 || min > 64) next.minPassword = t('validation.password');
      const rotation = Number(settings.security.rotationDays);
      if (!Number.isInteger(rotation) || rotation < 0 || rotation > 365) next.rotationDays = t('validation.rotation');
    }
    if (key === 'billing') {
      if (!settings.billing.invoicePrefix.trim()) next.invoicePrefix = t('validation.required');
      const tax = Number(settings.billing.taxRate);
      if (!Number.isFinite(tax) || tax < 0 || tax > 100) next.taxRate = t('validation.percent');
      const terms = Number(settings.billing.paymentTerms);
      if (!Number.isInteger(terms) || terms < 0 || terms > 365) next.paymentTerms = t('validation.terms');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(settings.billing.billingEmail.trim())) next.billingEmail = t('validation.email');
    }
    return next;
  }

  function saveSection(key: SectionKey) {
    const sectionErrors = validate(key);
    setErrors((current) => ({ ...current, [key]: sectionErrors }));
    if (Object.keys(sectionErrors).length > 0) return;

    const next = { ...settings };
    setSaved(next);
    setSavedSection(key);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      /* Storage can be unavailable (private mode); the form still works for the session. */
    }
  }

  function resetAll() {
    setSettings(DEFAULTS);
    setSaved(DEFAULTS);
    setSavedSection(null);
    setErrors({});
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* ignore */
    }
  }

  function isDirty(key: SectionKey) {
    return JSON.stringify(settings[key]) !== JSON.stringify(saved[key]);
  }

  return (
    <>
      <AdminPageHeader
        title={t('settings.title')}
        subtitle={t('settings.subtitle')}
        actions={
          <button
            type="button"
            onClick={resetAll}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-admin-line bg-white px-3.5 text-[0.78rem] font-semibold text-admin-ink/70 transition-colors hover:bg-admin-bg"
          >
            <AdminIcon name="renew" size={15} />
            {t('settings.reset')}
          </button>
        }
      />

      <Notice tone="info" className="mb-5">
        <div className="flex items-start gap-2">
          <span className="mt-0.5 shrink-0"><AdminIcon name="info" size={15} /></span>
          <span className="text-[0.78rem] leading-relaxed">{t('settings.notice')}</span>
        </div>
      </Notice>

      {!ADMIN_CAPABILITIES.platformSettings && (
        <p className="mb-3 text-[0.68rem] text-admin-muted">{t('settings.localOnly')}</p>
      )}

      <div className="space-y-3">
        {SECTIONS.map((section) => {
          const open = openSections.includes(section.key);
          const sectionErrors = errors[section.key] ?? {};
          const dirty = isDirty(section.key);
          return (
            <AdminPanel key={section.key} className={cn('overflow-hidden', open && 'border-admin-gold/50')}>
              <h2>
                <button
                  type="button"
                  onClick={() => toggleSection(section.key)}
                  aria-expanded={open}
                  aria-controls={`settings-panel-${section.key}`}
                  id={`settings-trigger-${section.key}`}
                  className="flex w-full items-center gap-3 px-4 py-3.5 text-start transition-colors hover:bg-admin-bg/60 sm:px-5"
                >
                  <span className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-lg', open ? 'bg-admin-navy text-admin-gold' : 'bg-admin-gold-soft text-admin-gold-ink')}>
                    <AdminIcon name={section.icon} size={17} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="text-[0.9rem] font-bold text-admin-navy">{t(`settings.sections.${section.key}.title`)}</span>
                      {dirty && <span className="rounded-full bg-admin-warning px-1.5 py-0.5 text-[0.55rem] font-bold uppercase tracking-wide text-admin-warning-ink">{t('settings.unsaved')}</span>}
                      {savedSection === section.key && !dirty && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-admin-success px-1.5 py-0.5 text-[0.55rem] font-bold uppercase tracking-wide text-admin-success-ink">
                          <AdminIcon name="check" size={10} />
                          {t('settings.saved')}
                        </span>
                      )}
                    </span>
                    <span className="mt-0.5 block text-[0.7rem] text-admin-muted">{t(`settings.sections.${section.key}.description`)}</span>
                  </span>
                  <AdminIcon name="chevron-down" size={18} className={cn('shrink-0 text-admin-muted transition-transform', open && 'rotate-180')} />
                </button>
              </h2>

              {open && (
                <div
                  id={`settings-panel-${section.key}`}
                  role="region"
                  aria-labelledby={`settings-trigger-${section.key}`}
                  className="border-t border-admin-line px-4 py-4 sm:px-5"
                >
                  {section.key === 'general' && (
                    <div className="grid gap-3 sm:grid-cols-2">
                      <AdminField label={t('settings.general.platformName')} htmlFor="s-platform-name" required error={sectionErrors.platformName}>
                        <AdminInput id="s-platform-name" value={settings.general.platformName} onChange={(event) => patch('general', { platformName: event.target.value })} />
                      </AdminField>
                      <AdminField label={t('settings.general.contactEmail')} htmlFor="s-contact-email" required error={sectionErrors.contactEmail}>
                        <AdminInput id="s-contact-email" type="email" value={settings.general.contactEmail} onChange={(event) => patch('general', { contactEmail: event.target.value })} />
                      </AdminField>
                      <AdminField label={t('settings.general.supportPhone')} htmlFor="s-support-phone">
                        <AdminInput id="s-support-phone" value={settings.general.supportPhone} onChange={(event) => patch('general', { supportPhone: event.target.value })} />
                      </AdminField>
                      <AdminField label={t('settings.general.currency')} htmlFor="s-currency">
                        <AdminSelect id="s-currency" value={settings.general.currency} onChange={(event) => patch('general', { currency: event.target.value })}>
                          <option value="DZD">DZD — Dinar algérien</option>
                          <option value="EUR">EUR — Euro</option>
                          <option value="USD">USD — Dollar</option>
                        </AdminSelect>
                      </AdminField>
                      <AdminField label={t('settings.general.timezone')} htmlFor="s-timezone">
                        <AdminSelect id="s-timezone" value={settings.general.timezone} onChange={(event) => patch('general', { timezone: event.target.value })}>
                          <option value="Africa/Algiers">Africa/Algiers (UTC+1)</option>
                          <option value="Europe/Paris">Europe/Paris</option>
                          <option value="UTC">UTC</option>
                        </AdminSelect>
                      </AdminField>
                      <AdminField label={t('settings.general.language')} htmlFor="s-language">
                        <AdminSelect id="s-language" value={settings.general.language} onChange={(event) => patch('general', { language: event.target.value })}>
                          <option value="fr">Français</option>
                          <option value="en">English</option>
                          <option value="ar">العربية</option>
                        </AdminSelect>
                      </AdminField>
                    </div>
                  )}

                  {section.key === 'notifications' && (
                    <div className="space-y-2.5">
                      <AdminToggle id="s-notif-agency" checked={settings.notifications.newAgency} onChange={(value) => patch('notifications', { newAgency: value })} label={t('settings.notifications.newAgency')} description={t('settings.notifications.newAgencyHint')} />
                      <AdminToggle id="s-notif-expiry" checked={settings.notifications.subscriptionExpiry} onChange={(value) => patch('notifications', { subscriptionExpiry: value })} label={t('settings.notifications.subscriptionExpiry')} description={t('settings.notifications.subscriptionExpiryHint')} />
                      <AdminToggle id="s-notif-weekly" checked={settings.notifications.weeklyReport} onChange={(value) => patch('notifications', { weeklyReport: value })} label={t('settings.notifications.weeklyReport')} description={t('settings.notifications.weeklyReportHint')} />
                      <AdminToggle id="s-notif-system" checked={settings.notifications.systemAlerts} onChange={(value) => patch('notifications', { systemAlerts: value })} label={t('settings.notifications.systemAlerts')} description={t('settings.notifications.systemAlertsHint')} />
                      <AdminField label={t('settings.notifications.expiryDays')} htmlFor="s-expiry-days" error={sectionErrors.expiryDays} hint={t('settings.notifications.expiryDaysHint')} className="max-w-xs">
                        <AdminInput id="s-expiry-days" type="number" min={1} max={90} value={settings.notifications.expiryDays} onChange={(event) => patch('notifications', { expiryDays: event.target.value })} />
                      </AdminField>
                    </div>
                  )}

                  {section.key === 'security' && (
                    <div className="space-y-3">
                      <div className="grid gap-3 sm:grid-cols-3">
                        <AdminField label={t('settings.security.sessionTimeout')} htmlFor="s-session" error={sectionErrors.sessionTimeout} hint={t('settings.security.sessionTimeoutHint')}>
                          <AdminInput id="s-session" type="number" min={5} max={240} value={settings.security.sessionTimeout} onChange={(event) => patch('security', { sessionTimeout: event.target.value })} />
                        </AdminField>
                        <AdminField label={t('settings.security.minPassword')} htmlFor="s-min-password" error={sectionErrors.minPassword}>
                          <AdminInput id="s-min-password" type="number" min={6} max={64} value={settings.security.minPassword} onChange={(event) => patch('security', { minPassword: event.target.value })} />
                        </AdminField>
                        <AdminField label={t('settings.security.rotationDays')} htmlFor="s-rotation" error={sectionErrors.rotationDays} hint={t('settings.security.rotationHint')}>
                          <AdminInput id="s-rotation" type="number" min={0} max={365} value={settings.security.rotationDays} onChange={(event) => patch('security', { rotationDays: event.target.value })} />
                        </AdminField>
                      </div>
                      <AdminToggle id="s-require-2fa" checked={settings.security.require2fa} onChange={(value) => patch('security', { require2fa: value })} label={t('settings.security.require2fa')} description={t('settings.security.require2faHint')} />
                    </div>
                  )}

                  {section.key === 'billing' && (
                    <div className="grid gap-3 sm:grid-cols-2">
                      <AdminField label={t('settings.billing.invoicePrefix')} htmlFor="s-invoice-prefix" required error={sectionErrors.invoicePrefix} hint={t('settings.billing.invoicePrefixHint')}>
                        <AdminInput id="s-invoice-prefix" maxLength={8} value={settings.billing.invoicePrefix} onChange={(event) => patch('billing', { invoicePrefix: event.target.value.toUpperCase() })} />
                      </AdminField>
                      <AdminField label={t('settings.billing.billingEmail')} htmlFor="s-billing-email" required error={sectionErrors.billingEmail}>
                        <AdminInput id="s-billing-email" type="email" value={settings.billing.billingEmail} onChange={(event) => patch('billing', { billingEmail: event.target.value })} />
                      </AdminField>
                      <AdminField label={t('settings.billing.taxRate')} htmlFor="s-tax" error={sectionErrors.taxRate}>
                        <AdminInput id="s-tax" type="number" min={0} max={100} value={settings.billing.taxRate} onChange={(event) => patch('billing', { taxRate: event.target.value })} />
                      </AdminField>
                      <AdminField label={t('settings.billing.paymentTerms')} htmlFor="s-terms" error={sectionErrors.paymentTerms} hint={t('settings.billing.paymentTermsHint')}>
                        <AdminInput id="s-terms" type="number" min={0} max={365} value={settings.billing.paymentTerms} onChange={(event) => patch('billing', { paymentTerms: event.target.value })} />
                      </AdminField>
                      <div className="sm:col-span-2">
                        <AdminToggle id="s-auto-renew" checked={settings.billing.autoRenew} onChange={(value) => patch('billing', { autoRenew: value })} label={t('settings.billing.autoRenew')} description={t('settings.billing.autoRenewHint')} />
                      </div>
                    </div>
                  )}

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-admin-line/70 pt-3">
                    <p className="text-[0.66rem] text-admin-muted">{t('settings.sectionHint')}</p>
                    <div className="flex items-center gap-2">
                      {savedSection === section.key && !dirty && (
                        <span className="inline-flex items-center gap-1 text-[0.68rem] font-semibold text-admin-success-ink">
                          <AdminIcon name="check" size={13} />
                          {t('settings.saved')}
                        </span>
                      )}
                      <SaveButton dirty={dirty} hydrated={hydrated} onClick={() => saveSection(section.key)} label={t('settings.saveSection')} />
                    </div>
                  </div>
                </div>
              )}
            </AdminPanel>
          );
        })}
      </div>
    </>
  );
}

function SaveButton({ dirty, hydrated, onClick, label }: { dirty: boolean; hydrated: boolean; onClick: () => void; label: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!hydrated}
      className={cn(
        'inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-[0.72rem] font-semibold transition-colors disabled:opacity-50',
        dirty ? 'bg-admin-navy text-white hover:bg-admin-navy-hover' : 'border border-admin-line bg-white text-admin-navy hover:bg-admin-bg',
      )}
    >
      <AdminIcon name="check" size={13} />
      {label}
    </button>
  );
}
