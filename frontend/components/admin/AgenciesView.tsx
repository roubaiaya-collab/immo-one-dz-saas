'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { ADMIN_CAPABILITIES, agencyAction, listAllAgencies, listPlans, updateAgency, type AgencyAction } from '@/lib/api/admin';
import type { Agency, AgencyStatus, Plan } from '@/lib/api/types';
import { useErrorMessage } from '@/lib/i18n/useErrorMessage';
import { formatDate, initials } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Modal } from '@/components/ui/Modal';
import { Notice } from '@/components/ui/Notice';
import { AdminIcon } from './AdminIcon';
import { AdminPageHeader } from './AdminPageHeader';
import { AdminEmpty, AdminPanel, AdminSkeletonRows } from './AdminPanel';
import { AdminStatusBadge } from './AdminStatusBadge';
import { AdminField, AdminInput, AdminSelect } from './AdminFields';

const PAGE_SIZE = 8;
type StatusFilter = 'all' | AgencyStatus;

const STATUS_ORDER: StatusFilter[] = ['all', 'pending', 'active', 'suspended'];

export default function AgenciesView() {
  const t = useTranslations('admin');
  const locale = useLocale();
  const errorMessage = useErrorMessage();
  const searchParams = useSearchParams();

  const [agencies, setAgencies] = useState<Agency[] | null>(null);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [query, setQuery] = useState(() => searchParams.get('q') ?? '');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>(() => {
    const status = searchParams.get('status');
    return status === 'pending' || status === 'active' || status === 'suspended' ? status : 'all';
  });
  const [cityFilter, setCityFilter] = useState('all');
  const [planFilter, setPlanFilter] = useState('all');
  const [page, setPage] = useState(1);

  const [confirm, setConfirm] = useState<{ agency: Agency; action: AgencyAction } | null>(null);
  const [editing, setEditing] = useState<Agency | null>(null);

  // Keep the filters in sync with the URL (global header search / deep links).
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- external URL state
    setQuery(searchParams.get('q') ?? '');
    const status = searchParams.get('status');
    setStatusFilter(status === 'pending' || status === 'active' || status === 'suspended' ? status : 'all');
    setPage(1);
  }, [searchParams]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([listAllAgencies(), listPlans().catch(() => [] as Plan[])])
      .then(([list, planList]) => {
        if (cancelled) return;
        setError(null);
        setAgencies(list);
        setPlans(planList);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(errorMessage(err));
        setAgencies([]);
      });
    return () => {
      cancelled = true;
    };
  }, [errorMessage, reloadToken]);

  const reload = useCallback(() => setReloadToken((value) => value + 1), []);

  const cities = useMemo(() => {
    return Array.from(new Set((agencies ?? []).map((agency) => agency.city))).sort((a, b) => a.localeCompare(b));
  }, [agencies]);

  const planNames = useMemo(() => {
    const fromPlans = plans.map((plan) => plan.name);
    const fromAgencies = (agencies ?? []).map((agency) => agency.plan).filter((value): value is string => Boolean(value));
    return Array.from(new Set([...fromPlans, ...fromAgencies])).sort((a, b) => a.localeCompare(b));
  }, [agencies, plans]);

  const statusCounts = useMemo(() => {
    const list = agencies ?? [];
    return {
      all: list.length,
      pending: list.filter((agency) => agency.status === 'pending').length,
      active: list.filter((agency) => agency.status === 'active').length,
      suspended: list.filter((agency) => agency.status === 'suspended').length,
    };
  }, [agencies]);

  const filtered = useMemo(() => {
    const value = query.trim().toLowerCase();
    return (agencies ?? []).filter((agency) => {
      if (statusFilter !== 'all' && agency.status !== statusFilter) return false;
      if (cityFilter !== 'all' && agency.city !== cityFilter) return false;
      if (planFilter !== 'all' && agency.plan !== planFilter) return false;
      if (!value) return true;
      return [agency.name, agency.city, agency.email, agency.phone, agency.manager_name ?? '', agency.plan ?? '']
        .join(' ')
        .toLowerCase()
        .includes(value);
    });
  }, [agencies, cityFilter, planFilter, query, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const actionsFor = (status: AgencyStatus): AgencyAction[] =>
    status === 'pending' ? ['approve', 'reject'] : status === 'active' ? ['suspend'] : ['reactivate'];

  const actionIcon = (action: AgencyAction) =>
    action === 'approve' || action === 'reactivate' ? 'check' : action === 'reject' ? 'close' : 'lock';

  const actionClass = (action: AgencyAction) =>
    action === 'reject' || action === 'suspend'
      ? 'border-admin-danger-ink/25 bg-admin-danger text-admin-danger-ink hover:bg-admin-danger/70'
      : 'border-admin-success-ink/25 bg-admin-success text-admin-success-ink hover:bg-admin-success/70';

  const runAction = useCallback(async () => {
    if (!confirm) return;
    setBusyId(confirm.agency.id);
    try {
      await agencyAction(confirm.agency.id, confirm.action);
      setFeedback(t('agencies.actionDone', { action: t(`action.${confirm.action}`), name: confirm.agency.name }));
      setConfirm(null);
      reload();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  }, [confirm, errorMessage, reload, t]);

  function resetFilters() {
    setQuery('');
    setStatusFilter('all');
    setCityFilter('all');
    setPlanFilter('all');
    setPage(1);
  }

  const hasFilters = query.trim() !== '' || statusFilter !== 'all' || cityFilter !== 'all' || planFilter !== 'all';

  return (
    <>
      <AdminPageHeader
        title={t('agencies.title')}
        subtitle={t('agencies.subtitle')}
        actions={
          <button
            type="button"
            onClick={reload}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-admin-line bg-white px-3.5 text-[0.78rem] font-semibold text-admin-navy transition-colors hover:bg-admin-bg"
          >
            <AdminIcon name="renew" size={15} />
            {t('common.refresh')}
          </button>
        }
      />

      {error && (
        <Notice tone="error" role="alert" className="mb-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{error}</span>
            <Button size="sm" variant="secondary" onClick={reload}>
              {t('common.retry')}
            </Button>
          </div>
        </Notice>
      )}
      {feedback && (
        <Notice tone="success" role="status" className="mb-5">
          <div className="flex items-center justify-between gap-3">
            <span>{feedback}</span>
            <button type="button" onClick={() => setFeedback(null)} className="text-xs font-semibold underline">
              {t('common.close')}
            </button>
          </div>
        </Notice>
      )}

      <AdminPanel>
        <div className="border-b border-admin-line p-4 sm:p-5">
          <div className="flex flex-wrap items-center gap-2">
            {STATUS_ORDER.map((status) => {
              const active = statusFilter === status;
              const count = statusCounts[status];
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => {
                    setStatusFilter(status);
                    setPage(1);
                  }}
                  aria-pressed={active}
                  className={
                    active
                      ? 'inline-flex items-center gap-2 rounded-lg bg-admin-navy px-3 py-1.5 text-[0.72rem] font-semibold text-white'
                      : 'inline-flex items-center gap-2 rounded-lg border border-admin-line bg-white px-3 py-1.5 text-[0.72rem] font-semibold text-admin-ink/70 transition-colors hover:bg-admin-bg'
                  }
                >
                  {status === 'all' ? t('agencies.tabs.all') : t(`status.${status}`)}
                  <span
                    className={
                      active
                        ? 'rounded-full bg-white/15 px-1.5 text-[0.62rem] font-bold text-admin-gold'
                        : 'rounded-full bg-admin-bg px-1.5 text-[0.62rem] font-bold text-admin-muted'
                    }
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
            <div className="relative">
              <span className="pointer-events-none absolute inset-y-0 start-3 flex items-center text-admin-muted" aria-hidden="true">
                <AdminIcon name="search" size={15} />
              </span>
              <label htmlFor="agency-search" className="sr-only">{t('agencies.searchLabel')}</label>
              <AdminInput
                id="agency-search"
                type="search"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setPage(1);
                }}
                placeholder={t('agencies.searchPlaceholder')}
                className="ps-9"
              />
            </div>
            <div>
              <label htmlFor="agency-city" className="sr-only">{t('agencies.filters.city')}</label>
              <AdminSelect id="agency-city" value={cityFilter} onChange={(event) => { setCityFilter(event.target.value); setPage(1); }}>
                <option value="all">{t('agencies.filters.allCities')}</option>
                {cities.map((city) => (
                  <option key={city} value={city}>{city}</option>
                ))}
              </AdminSelect>
            </div>
            <div>
              <label htmlFor="agency-plan" className="sr-only">{t('agencies.filters.plan')}</label>
              <AdminSelect id="agency-plan" value={planFilter} onChange={(event) => { setPlanFilter(event.target.value); setPage(1); }}>
                <option value="all">{t('agencies.filters.allPlans')}</option>
                {planNames.map((plan) => (
                  <option key={plan} value={plan}>{plan}</option>
                ))}
              </AdminSelect>
            </div>
            <button
              type="button"
              onClick={resetFilters}
              disabled={!hasFilters}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-admin-line px-3 text-[0.72rem] font-semibold text-admin-ink/70 transition-colors hover:bg-admin-bg disabled:cursor-not-allowed disabled:opacity-40"
            >
              <AdminIcon name="close" size={13} />
              {t('agencies.filters.reset')}
            </button>
          </div>
        </div>

        <div className="admin-scroll overflow-x-auto">
          {agencies === null ? (
            <div className="p-4">
              <AdminSkeletonRows rows={6} columns={5} />
            </div>
          ) : pageRows.length === 0 ? (
            <AdminEmpty
              title={hasFilters ? t('agencies.empty.filteredTitle') : t('agencies.empty.title')}
              description={hasFilters ? t('agencies.empty.filteredDescription') : t('agencies.empty.description')}
              action={
                hasFilters ? (
                  <Button size="sm" variant="secondary" onClick={resetFilters}>
                    {t('agencies.filters.reset')}
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <table className="w-full min-w-[54rem] border-collapse text-start text-[0.78rem]">
              <thead>
                <tr className="bg-admin-gold-soft text-[0.62rem] uppercase tracking-[0.07em] text-admin-navy">
                  <th scope="col" className="px-4 py-3 text-start font-bold">{t('agencies.col.name')}</th>
                  <th scope="col" className="px-4 py-3 text-start font-bold">{t('agencies.col.city')}</th>
                  <th scope="col" className="px-4 py-3 text-start font-bold">{t('agencies.col.contact')}</th>
                  <th scope="col" className="px-4 py-3 text-start font-bold">{t('agencies.col.plan')}</th>
                  <th scope="col" className="px-4 py-3 text-start font-bold">{t('agencies.col.status')}</th>
                  <th scope="col" className="px-4 py-3 text-start font-bold">{t('agencies.col.created')}</th>
                  <th scope="col" className="px-4 py-3 text-end font-bold">{t('agencies.col.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-admin-line/70">
                {pageRows.map((agency) => {
                  const actions = actionsFor(agency.status);
                  return (
                    <tr key={agency.id} className={busyId === agency.id ? 'opacity-60' : 'hover:bg-admin-bg/70'}>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-admin-navy text-[0.62rem] font-bold text-admin-gold">
                            {initials(agency.name)}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-admin-navy">{agency.name}</p>
                            <p className="truncate text-[0.65rem] text-admin-muted">{agency.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-admin-ink">{agency.city}</td>
                      <td className="px-4 py-3">
                        <p className="text-admin-ink">{agency.phone || '—'}</p>
                        <p className="text-[0.65rem] text-admin-muted">{agency.manager_name || '—'}</p>
                      </td>
                      <td className="px-4 py-3 text-admin-ink">{agency.plan ?? t('agencies.noPlan')}</td>
                      <td className="px-4 py-3">
                        <AdminStatusBadge status={agency.status}>{t(`status.${agency.status}`)}</AdminStatusBadge>
                      </td>
                      <td className="px-4 py-3 text-admin-muted">{formatDate(agency.created_at, locale)}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEditing(agency)}
                            title={t('agencies.edit')}
                            aria-label={`${t('agencies.edit')} ${agency.name}`}
                            className="grid h-8 w-8 place-items-center rounded-lg border border-admin-line bg-white text-admin-navy transition-colors hover:bg-admin-gold-soft"
                          >
                            <AdminIcon name="edit" size={14} />
                          </button>
                          {actions.map((action) => (
                            <button
                              key={action}
                              type="button"
                              disabled={busyId === agency.id}
                              onClick={() => setConfirm({ agency, action })}
                              title={t(`action.${action}`)}
                              aria-label={`${t(`action.${action}`)} ${agency.name}`}
                              className={`grid h-8 w-8 place-items-center rounded-lg border transition-colors disabled:opacity-50 ${actionClass(action)}`}
                            >
                              <AdminIcon name={actionIcon(action)} size={14} />
                            </button>
                          ))}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {agencies !== null && filtered.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-admin-line px-4 py-3 text-[0.7rem] text-admin-muted">
            <p>
              {t('agencies.showing', {
                from: (safePage - 1) * PAGE_SIZE + 1,
                to: Math.min(safePage * PAGE_SIZE, filtered.length),
                total: filtered.length,
              })}
            </p>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPage((value) => Math.max(1, value - 1))}
                disabled={safePage <= 1}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-admin-line bg-white px-2.5 font-semibold text-admin-navy transition-colors hover:bg-admin-bg disabled:opacity-40"
              >
                <AdminIcon name="chevron-left" size={14} className="rtl:rotate-180" />
                {t('common.prev')}
              </button>
              <span className="px-2 font-semibold text-admin-ink">
                {t('common.pageOf', { page: safePage, pages: totalPages })}
              </span>
              <button
                type="button"
                onClick={() => setPage((value) => Math.min(totalPages, value + 1))}
                disabled={safePage >= totalPages}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-admin-line bg-white px-2.5 font-semibold text-admin-navy transition-colors hover:bg-admin-bg disabled:opacity-40"
              >
                {t('common.next')}
                <AdminIcon name="chevron-right" size={14} className="rtl:rotate-180" />
              </button>
            </div>
          </div>
        )}
      </AdminPanel>

      <ConfirmDialog
        open={confirm !== null}
        title={t('agencies.confirmTitle')}
        description={
          confirm
            ? t('agencies.confirmBody', { action: t(`action.${confirm.action}`), name: confirm.agency.name })
            : undefined
        }
        confirmLabel={t('common.confirm')}
        cancelLabel={t('common.cancel')}
        tone={confirm && (confirm.action === 'reject' || confirm.action === 'suspend') ? 'danger' : 'primary'}
        busy={busyId !== null}
        onConfirm={runAction}
        onCancel={() => setConfirm(null)}
      />

      {editing && (
        <AgencyEditModal
          key={editing.id}
          agency={editing}
          planNames={planNames}
          onClose={() => setEditing(null)}
          onSaved={(name) => {
            setEditing(null);
            setFeedback(t('agencies.saved', { name }));
            reload();
          }}
        />
      )}
    </>
  );
}

function AgencyEditModal({
  agency,
  planNames,
  onClose,
  onSaved,
}: {
  agency: Agency;
  planNames: string[];
  onClose: () => void;
  onSaved: (name: string) => void;
}) {
  const t = useTranslations('admin');
  const errorMessage = useErrorMessage();

  const [name, setName] = useState(agency.name);
  const [city, setCity] = useState(agency.city);
  const [email, setEmail] = useState(agency.email);
  const [phone, setPhone] = useState(agency.phone);
  const [manager, setManager] = useState(agency.manager_name ?? '');
  const [plan, setPlan] = useState(agency.plan ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit() {
    const nextErrors: Record<string, string> = {};
    if (!name.trim()) nextErrors.name = t('validation.required');
    if (!city.trim()) nextErrors.city = t('validation.required');
    if (!email.trim()) nextErrors.email = t('validation.required');
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) nextErrors.email = t('validation.email');
    if (!phone.trim()) nextErrors.phone = t('validation.required');
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSaving(true);
    setSubmitError(null);
    try {
      await updateAgency(agency.id, {
        name: name.trim(),
        city: city.trim(),
        email: email.trim(),
        phone: phone.trim(),
        manager_name: manager.trim() || null,
        plan: plan || null,
      });
      onSaved(name.trim());
    } catch (err) {
      setSubmitError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={t('agencies.editTitle')}
      subtitle={agency.name}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            {t('common.cancel')}
          </Button>
          <Button onClick={submit} disabled={saving || !ADMIN_CAPABILITIES.updateAgency}>
            {saving ? t('common.saving') : t('common.save')}
          </Button>
        </>
      }
    >
      {!ADMIN_CAPABILITIES.updateAgency && (
        <Notice tone="warning" className="mb-4">
          {t('agencies.updateCapability')}
        </Notice>
      )}
      {submitError && (
        <Notice tone="error" role="alert" className="mb-4">
          {submitError}
        </Notice>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <AdminField label={t('agencies.form.name')} htmlFor="edit-name" required error={errors.name}>
          <AdminInput id="edit-name" value={name} onChange={(event) => setName(event.target.value)} disabled={!ADMIN_CAPABILITIES.updateAgency} />
        </AdminField>
        <AdminField label={t('agencies.form.city')} htmlFor="edit-city" required error={errors.city}>
          <AdminInput id="edit-city" value={city} onChange={(event) => setCity(event.target.value)} disabled={!ADMIN_CAPABILITIES.updateAgency} />
        </AdminField>
        <AdminField label={t('agencies.form.email')} htmlFor="edit-email" required error={errors.email}>
          <AdminInput id="edit-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} disabled={!ADMIN_CAPABILITIES.updateAgency} />
        </AdminField>
        <AdminField label={t('agencies.form.phone')} htmlFor="edit-phone" required error={errors.phone}>
          <AdminInput id="edit-phone" value={phone} onChange={(event) => setPhone(event.target.value)} disabled={!ADMIN_CAPABILITIES.updateAgency} />
        </AdminField>
        <AdminField label={t('agencies.form.manager')} htmlFor="edit-manager">
          <AdminInput id="edit-manager" value={manager} onChange={(event) => setManager(event.target.value)} disabled={!ADMIN_CAPABILITIES.updateAgency} />
        </AdminField>
        <AdminField label={t('agencies.form.plan')} htmlFor="edit-plan">
          <AdminSelect id="edit-plan" value={plan} onChange={(event) => setPlan(event.target.value)} disabled={!ADMIN_CAPABILITIES.updateAgency}>
            <option value="">{t('agencies.noPlan')}</option>
            {planNames.map((planName) => (
              <option key={planName} value={planName}>{planName}</option>
            ))}
          </AdminSelect>
        </AdminField>
      </div>
    </Modal>
  );
}
