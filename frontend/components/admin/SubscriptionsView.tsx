'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import {
  ADMIN_CAPABILITIES,
  cancelSubscription,
  createPlan,
  getAgencySubscriptions,
  getSubscriptionSummary,
  listPlans,
  renewSubscription,
  savePlan,
  updateSubscription,
} from '@/lib/api/admin';
import type { AgencySubscription, AgencySubscriptionStatus, PaymentStatus, Plan, SubscriptionSummary } from '@/lib/api/types';
import { useErrorMessage } from '@/lib/i18n/useErrorMessage';
import { formatDate, formatMoney } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Modal } from '@/components/ui/Modal';
import { Notice } from '@/components/ui/Notice';
import { AdminIcon } from './AdminIcon';
import { AdminPageHeader } from './AdminPageHeader';
import { AdminStatCard } from './AdminStatCard';
import { AdminEmpty, AdminPanel, AdminPanelBody } from './AdminPanel';
import { AdminStatusBadge, type AdminStatus } from './AdminStatusBadge';
import { AdminField, AdminInput, AdminSelect, AdminTextarea, AdminToggle } from './AdminFields';

type Tab = 'subscriptions' | 'offers';
type SubscriptionAction = 'renew' | 'cancel';

const SUB_STATUSES: AgencySubscriptionStatus[] = ['active', 'pending', 'expired', 'suspended'];

function paymentStatus(value: PaymentStatus): AdminStatus {
  return value === 'paid' ? 'paid' : value === 'pending' ? 'pending' : 'failed';
}

export default function SubscriptionsView() {
  const t = useTranslations('admin');
  const locale = useLocale();
  const errorMessage = useErrorMessage();
  const searchParams = useSearchParams();

  const [tab, setTab] = useState<Tab>(() => (searchParams.get('tab') === 'offers' ? 'offers' : 'subscriptions'));
  const [plans, setPlans] = useState<Plan[] | null>(null);
  const [subscriptions, setSubscriptions] = useState<AgencySubscription[] | null>(null);
  const [summary, setSummary] = useState<SubscriptionSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [subsError, setSubsError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [busy, setBusy] = useState(false);

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | AgencySubscriptionStatus>('all');

  const [confirm, setConfirm] = useState<{ subscription: AgencySubscription; action: SubscriptionAction } | null>(null);
  const [managing, setManaging] = useState<AgencySubscription | null>(null);
  const [offerModal, setOfferModal] = useState<{ open: boolean; plan: Plan | null }>({ open: false, plan: null });

  useEffect(() => {
    let cancelled = false;
    let localSubsError: string | null = null;

    Promise.all([
      listPlans(),
      getAgencySubscriptions().catch((err: unknown) => {
        localSubsError = errorMessage(err);
        return [] as AgencySubscription[];
      }),
      getSubscriptionSummary().catch(() => null),
    ])
      .then(([planList, subList, subSummary]) => {
        if (cancelled) return;
        setError(null);
        setSubsError(localSubsError);
        setPlans(planList);
        setSubscriptions(subList);
        setSummary(subSummary);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(errorMessage(err));
        setPlans([]);
        setSubscriptions([]);
      });
    return () => {
      cancelled = true;
    };
  }, [errorMessage, reloadToken]);

  const reload = useCallback(() => setReloadToken((value) => value + 1), []);

  const filteredSubscriptions = useMemo(() => {
    const value = query.trim().toLowerCase();
    return (subscriptions ?? []).filter((subscription) => {
      if (statusFilter !== 'all' && subscription.status !== statusFilter) return false;
      if (!value) return true;
      return [subscription.agency_name, subscription.plan_name, subscription.status]
        .join(' ')
        .toLowerCase()
        .includes(value);
    });
  }, [query, statusFilter, subscriptions]);

  const runAction = useCallback(async () => {
    if (!confirm) return;
    setBusy(true);
    try {
      if (confirm.action === 'renew') {
        await renewSubscription(confirm.subscription.id);
        setFeedback(t('subscriptions.renewed', { name: confirm.subscription.agency_name }));
      } else {
        await cancelSubscription(confirm.subscription.id);
        setFeedback(t('subscriptions.cancelled', { name: confirm.subscription.agency_name }));
      }
      setConfirm(null);
      reload();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }, [confirm, errorMessage, reload, t]);

  const planCount = plans?.length ?? 0;

  return (
    <>
      <AdminPageHeader
        title={t('subscriptions.title')}
        subtitle={t('subscriptions.subtitle')}
        actions={
          <button
            type="button"
            onClick={() => setOfferModal({ open: true, plan: null })}
            disabled={!ADMIN_CAPABILITIES.createPlan}
            title={!ADMIN_CAPABILITIES.createPlan ? t('offers.capability') : undefined}
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-admin-navy px-3.5 text-[0.78rem] font-semibold text-white transition-colors hover:bg-admin-navy-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            <AdminIcon name="plus" size={15} />
            {t('offers.add')}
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
      {subsError && (
        <Notice tone="warning" className="mb-5">
          {t('subscriptions.notAvailable')}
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

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <AdminStatCard
          tone="gold"
          label={t('subscriptions.summary.total')}
          value={summary ? summary.total : subscriptions?.length ?? '—'}
          icon={<AdminIcon name="card" size={20} />}
        />
        <AdminStatCard
          tone="green"
          label={t('subscriptions.summary.active')}
          value={summary ? summary.active : '—'}
          icon={<AdminIcon name="check" size={20} />}
        />
        <AdminStatCard
          tone="pink"
          label={t('subscriptions.summary.attention')}
          value={summary ? summary.pending + summary.expired : '—'}
          hint={summary ? t('subscriptions.summary.attentionHint', { pending: summary.pending, expired: summary.expired }) : undefined}
          icon={<AdminIcon name="alert" size={20} />}
        />
        <AdminStatCard
          tone="blue"
          label={t('subscriptions.summary.revenue')}
          value={summary ? formatMoney(summary.monthlyRevenue, locale) : '—'}
          icon={<AdminIcon name="wallet" size={20} />}
        />
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-1.5 rounded-xl border border-admin-line bg-white p-1.5">
        {(['subscriptions', 'offers'] as Tab[]).map((value) => {
          const active = tab === value;
          return (
            <button
              key={value}
              type="button"
              onClick={() => setTab(value)}
              aria-pressed={active}
              className={
                active
                  ? 'inline-flex items-center gap-2 rounded-lg bg-admin-navy px-3.5 py-2 text-[0.78rem] font-semibold text-white'
                  : 'inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-[0.78rem] font-semibold text-admin-ink/65 transition-colors hover:bg-admin-bg'
              }
            >
              <AdminIcon name={value === 'subscriptions' ? 'card' : 'tag'} size={15} />
              {value === 'subscriptions' ? t('subscriptions.tabs.list') : t('subscriptions.tabs.offers')}
              <span className={active ? 'rounded-full bg-white/15 px-1.5 text-[0.6rem] font-bold text-admin-gold' : 'rounded-full bg-admin-bg px-1.5 text-[0.6rem] font-bold text-admin-muted'}>
                {value === 'subscriptions' ? subscriptions?.length ?? 0 : planCount}
              </span>
            </button>
          );
        })}
      </div>

      {tab === 'subscriptions' ? (
        <AdminPanel className="mt-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-admin-line p-4 sm:p-5">
            <div className="flex flex-1 flex-wrap items-center gap-2">
              <div className="relative min-w-[12rem] flex-1 sm:max-w-xs">
                <span className="pointer-events-none absolute inset-y-0 start-3 flex items-center text-admin-muted" aria-hidden="true">
                  <AdminIcon name="search" size={15} />
                </span>
                <label htmlFor="subscription-search" className="sr-only">{t('subscriptions.searchLabel')}</label>
                <AdminInput
                  id="subscription-search"
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={t('subscriptions.searchPlaceholder')}
                  className="ps-9"
                />
              </div>
              <label htmlFor="subscription-status" className="sr-only">{t('subscriptions.filters.status')}</label>
              <AdminSelect
                id="subscription-status"
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value as 'all' | AgencySubscriptionStatus)}
                className="w-auto min-w-[9rem]"
              >
                <option value="all">{t('subscriptions.filters.allStatuses')}</option>
                {SUB_STATUSES.map((status) => (
                  <option key={status} value={status}>{t(`status.${status}`)}</option>
                ))}
              </AdminSelect>
            </div>
            <button
              type="button"
              onClick={reload}
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-admin-line px-3 text-[0.72rem] font-semibold text-admin-navy hover:bg-admin-bg"
            >
              <AdminIcon name="renew" size={14} />
              {t('common.refresh')}
            </button>
          </div>

          <div className="admin-scroll overflow-x-auto">
            {subscriptions === null ? (
              <AdminPanelBody className="space-y-2">
                {Array.from({ length: 5 }).map((_, index) => (
                  <div key={index} className="h-11 animate-pulse rounded-lg bg-admin-line/40" />
                ))}
              </AdminPanelBody>
            ) : filteredSubscriptions.length === 0 ? (
              <AdminEmpty
                title={t('subscriptions.empty.title')}
                description={subsError ? t('subscriptions.empty.unavailable') : t('subscriptions.empty.description')}
              />
            ) : (
              <table className="w-full min-w-[56rem] border-collapse text-start text-[0.78rem]">
                <thead>
                  <tr className="bg-admin-gold-soft text-[0.62rem] uppercase tracking-[0.07em] text-admin-navy">
                    <th scope="col" className="px-4 py-3 text-start font-bold">{t('subscriptions.col.agency')}</th>
                    <th scope="col" className="px-4 py-3 text-start font-bold">{t('subscriptions.col.plan')}</th>
                    <th scope="col" className="px-4 py-3 text-start font-bold">{t('subscriptions.col.started')}</th>
                    <th scope="col" className="px-4 py-3 text-start font-bold">{t('subscriptions.col.expires')}</th>
                    <th scope="col" className="px-4 py-3 text-start font-bold">{t('subscriptions.col.price')}</th>
                    <th scope="col" className="px-4 py-3 text-start font-bold">{t('subscriptions.col.payment')}</th>
                    <th scope="col" className="px-4 py-3 text-start font-bold">{t('subscriptions.col.status')}</th>
                    <th scope="col" className="px-4 py-3 text-end font-bold">{t('subscriptions.col.actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-admin-line/70">
                  {filteredSubscriptions.map((subscription) => {
                    const expired = new Date(subscription.expires_at) < new Date(new Date().toISOString().slice(0, 10));
                    return (
                      <tr key={subscription.id} className="hover:bg-admin-bg/70">
                        <td className="px-4 py-3">
                          <p className="font-semibold text-admin-navy">{subscription.agency_name}</p>
                          <p className="text-[0.65rem] text-admin-muted">#{subscription.agency_id}</p>
                        </td>
                        <td className="px-4 py-3 text-admin-ink">{subscription.plan_name}</td>
                        <td className="px-4 py-3 text-admin-muted">{formatDate(subscription.started_at, locale)}</td>
                        <td className={`px-4 py-3 ${expired ? 'font-semibold text-admin-danger-ink' : 'text-admin-muted'}`}>
                          {formatDate(subscription.expires_at, locale)}
                        </td>
                        <td className="px-4 py-3 font-semibold text-admin-ink">{formatMoney(subscription.price, locale)}</td>
                        <td className="px-4 py-3">
                          <AdminStatusBadge status={paymentStatus(subscription.payment_status)}>
                            {t(`payment.${subscription.payment_status}`)}
                          </AdminStatusBadge>
                        </td>
                        <td className="px-4 py-3">
                          <AdminStatusBadge status={subscription.status}>{t(`status.${subscription.status}`)}</AdminStatusBadge>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setManaging(subscription)}
                              title={t('subscriptions.actions.manage')}
                              aria-label={`${t('subscriptions.actions.manage')} ${subscription.agency_name}`}
                              className="grid h-8 w-8 place-items-center rounded-lg border border-admin-line bg-white text-admin-navy hover:bg-admin-gold-soft"
                            >
                              <AdminIcon name="settings" size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirm({ subscription, action: 'renew' })}
                              title={t('subscriptions.actions.renew')}
                              aria-label={`${t('subscriptions.actions.renew')} ${subscription.agency_name}`}
                              className="grid h-8 w-8 place-items-center rounded-lg border border-admin-success-ink/25 bg-admin-success text-admin-success-ink hover:bg-admin-success/70"
                            >
                              <AdminIcon name="renew" size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirm({ subscription, action: 'cancel' })}
                              title={t('subscriptions.actions.cancel')}
                              aria-label={`${t('subscriptions.actions.cancel')} ${subscription.agency_name}`}
                              className="grid h-8 w-8 place-items-center rounded-lg border border-admin-danger-ink/25 bg-admin-danger text-admin-danger-ink hover:bg-admin-danger/70"
                            >
                              <AdminIcon name="lock" size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </AdminPanel>
      ) : (
        <div className="mt-4">
          {!ADMIN_CAPABILITIES.createPlan && (
            <Notice tone="warning" className="mb-4">
              {t('offers.capability')}
            </Notice>
          )}
          {plans === null ? (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 3 }).map((_, index) => (
                <div key={index} className="h-64 animate-pulse rounded-xl border border-admin-line bg-admin-line/30" />
              ))}
            </div>
          ) : plans.length === 0 ? (
            <AdminPanel>
              <AdminEmpty title={t('offers.empty')} />
            </AdminPanel>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {plans.map((plan, index) => (
                <AdminPanel key={plan.id} className={index === 1 ? 'border-admin-gold ring-1 ring-admin-gold/30' : undefined}>
                  <div className="flex items-start justify-between gap-2 px-4 pt-4 sm:px-5">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-[1rem] font-bold text-admin-gold-text">{plan.name}</h3>
                        {plan.active === false ? (
                          <span className="rounded-full border border-admin-line bg-admin-bg px-2 py-0.5 text-[0.58rem] font-bold uppercase text-admin-muted">
                            {t('offers.inactive')}
                          </span>
                        ) : (
                          <span className="rounded-full border border-admin-success-ink/25 bg-admin-success px-2 py-0.5 text-[0.58rem] font-bold uppercase text-admin-success-ink">
                            {t('offers.active')}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-[0.68rem] leading-relaxed text-admin-muted">{plan.description ?? '—'}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setOfferModal({ open: true, plan })}
                      title={t('offers.edit')}
                      aria-label={`${t('offers.edit')} ${plan.name}`}
                      className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-admin-line bg-white text-admin-navy hover:bg-admin-gold-soft"
                    >
                      <AdminIcon name="edit" size={14} />
                    </button>
                  </div>
                  <div className="px-4 pt-3 sm:px-5">
                    <p className="text-[1.6rem] font-bold leading-none text-admin-navy">{formatMoney(plan.price, locale)}</p>
                    <p className="text-[0.65rem] text-admin-muted">{t('offers.perMonth')}</p>
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-1.5 px-4 sm:px-5">
                    <div className="rounded-lg bg-admin-bg px-2 py-2 text-center">
                      <p className="text-[0.6rem] uppercase tracking-wide text-admin-muted">{t('offers.users')}</p>
                      <p className="text-[0.8rem] font-bold text-admin-navy">{plan.max_users ?? '—'}</p>
                    </div>
                    <div className="rounded-lg bg-admin-bg px-2 py-2 text-center">
                      <p className="text-[0.6rem] uppercase tracking-wide text-admin-muted">{t('offers.agents')}</p>
                      <p className="text-[0.8rem] font-bold text-admin-navy">{plan.max_agents ?? t('offers.unlimited')}</p>
                    </div>
                    <div className="rounded-lg bg-admin-bg px-2 py-2 text-center">
                      <p className="text-[0.6rem] uppercase tracking-wide text-admin-muted">{t('offers.properties')}</p>
                      <p className="text-[0.8rem] font-bold text-admin-navy">{plan.max_properties ?? t('offers.unlimited')}</p>
                    </div>
                  </div>
                  <ul className="mt-3 space-y-1.5 px-4 pb-4 sm:px-5 sm:pb-5">
                    {(plan.features ?? []).map((feature) => (
                      <li key={feature} className="flex items-start gap-2 text-[0.72rem] text-admin-ink">
                        <span className="mt-0.5 text-admin-success-ink"><AdminIcon name="check" size={13} /></span>
                        {feature}
                      </li>
                    ))}
                    {(plan.features ?? []).length === 0 && (
                      <li className="text-[0.7rem] text-admin-muted">
                        {t('offers.duration', { count: plan.duration_months ?? 1 })}
                      </li>
                    )}
                  </ul>
                </AdminPanel>
              ))}
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={confirm !== null}
        title={confirm?.action === 'cancel' ? t('subscriptions.cancelConfirmTitle') : t('subscriptions.renewConfirmTitle')}
        description={
          confirm
            ? t(confirm.action === 'cancel' ? 'subscriptions.cancelConfirmBody' : 'subscriptions.renewConfirmBody', {
                name: confirm.subscription.agency_name,
                plan: confirm.subscription.plan_name,
              })
            : undefined
        }
        confirmLabel={t(confirm?.action === 'cancel' ? 'subscriptions.actions.cancel' : 'subscriptions.actions.renew')}
        cancelLabel={t('common.cancel')}
        tone={confirm?.action === 'cancel' ? 'danger' : 'primary'}
        busy={busy}
        onConfirm={runAction}
        onCancel={() => setConfirm(null)}
      />

      {managing && (
        <ManageSubscriptionModal
          key={managing.id}
          subscription={managing}
          plans={plans ?? []}
          onClose={() => setManaging(null)}
          onSaved={(name) => {
            setManaging(null);
            setFeedback(t('subscriptions.updated', { name }));
            reload();
          }}
        />
      )}

      {offerModal.open && (
        <OfferModal
          key={offerModal.plan?.id ?? 'new'}
          plan={offerModal.plan}
          onClose={() => setOfferModal({ open: false, plan: null })}
          onSaved={(name) => {
            setOfferModal({ open: false, plan: null });
            setFeedback(t('offers.saved', { name }));
            reload();
          }}
        />
      )}
    </>
  );
}

function ManageSubscriptionModal({
  subscription,
  plans,
  onClose,
  onSaved,
}: {
  subscription: AgencySubscription;
  plans: Plan[];
  onClose: () => void;
  onSaved: (name: string) => void;
}) {
  const t = useTranslations('admin');
  const locale = useLocale();
  const errorMessage = useErrorMessage();

  const [planId, setPlanId] = useState(subscription.plan_id);
  const [status, setStatus] = useState<AgencySubscriptionStatus>(subscription.status);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit() {
    const plan = plans.find((item) => item.id === planId);
    setSaving(true);
    setSubmitError(null);
    try {
      await updateSubscription(subscription.id, {
        plan_id: planId,
        plan_name: plan?.name ?? subscription.plan_name,
        price: plan?.price ?? subscription.price,
        status,
      });
      onSaved(subscription.agency_name);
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
      title={t('subscriptions.manageTitle')}
      subtitle={subscription.agency_name}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            {t('common.cancel')}
          </Button>
          <Button onClick={submit} disabled={saving || !ADMIN_CAPABILITIES.manageSubscriptions}>
            {saving ? t('common.saving') : t('common.save')}
          </Button>
        </>
      }
    >
      {!ADMIN_CAPABILITIES.manageSubscriptions && (
        <Notice tone="warning" className="mb-4">
          {t('subscriptions.manageCapability')}
        </Notice>
      )}
      {submitError && (
        <Notice tone="error" role="alert" className="mb-4">
          {submitError}
        </Notice>
      )}
      <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <AdminField label={t('subscriptions.form.plan')} htmlFor="manage-plan">
              <AdminSelect id="manage-plan" value={planId} onChange={(event) => setPlanId(event.target.value)} disabled={!ADMIN_CAPABILITIES.manageSubscriptions}>
                {plans.map((plan) => (
                  <option key={plan.id} value={plan.id}>
                    {plan.name} — {formatMoney(plan.price, locale)}
                  </option>
                ))}
              </AdminSelect>
            </AdminField>
            <AdminField label={t('subscriptions.form.status')} htmlFor="manage-status">
              <AdminSelect
                id="manage-status"
                value={status}
                onChange={(event) => setStatus(event.target.value as AgencySubscriptionStatus)}
                disabled={!ADMIN_CAPABILITIES.manageSubscriptions}
              >
                {SUB_STATUSES.map((value) => (
                  <option key={value} value={value}>{t(`status.${value}`)}</option>
                ))}
              </AdminSelect>
            </AdminField>
          </div>
          <div className="grid gap-3 rounded-lg border border-admin-line bg-admin-bg/60 p-3 sm:grid-cols-2">
            <div>
              <p className="text-[0.62rem] uppercase tracking-wide text-admin-muted">{t('subscriptions.form.started')}</p>
              <p className="text-[0.78rem] font-semibold text-admin-ink">{formatDate(subscription.started_at, locale)}</p>
            </div>
            <div>
              <p className="text-[0.62rem] uppercase tracking-wide text-admin-muted">{t('subscriptions.form.expires')}</p>
              <p className="text-[0.78rem] font-semibold text-admin-ink">{formatDate(subscription.expires_at, locale)}</p>
            </div>
          </div>
        </div>
    </Modal>
  );
}

function OfferModal({
  plan,
  onClose,
  onSaved,
}: {
  plan: Plan | null;
  onClose: () => void;
  onSaved: (name: string) => void;
}) {
  const t = useTranslations('admin');
  const locale = useLocale();
  const errorMessage = useErrorMessage();

  const [name, setName] = useState(plan?.name ?? '');
  const [price, setPrice] = useState(plan ? String(plan.price) : '0');
  const [maxAgents, setMaxAgents] = useState(plan?.max_agents == null ? '' : String(plan.max_agents));
  const [maxProperties, setMaxProperties] = useState(plan?.max_properties == null ? '' : String(plan.max_properties));
  const [maxUsers, setMaxUsers] = useState(plan?.max_users == null ? '' : String(plan.max_users));
  const [duration, setDuration] = useState(String(plan?.duration_months ?? 1));
  const [description, setDescription] = useState(plan?.description ?? '');
  const [features, setFeatures] = useState((plan?.features ?? []).join('\n'));
  const [active, setActive] = useState(plan?.active ?? true);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const toLimit = (value: string): number | null => (value.trim() === '' ? null : Number(value));

  async function submit() {
    const nextErrors: Record<string, string> = {};
    if (!name.trim()) nextErrors.name = t('validation.required');
    const priceValue = Number(price);
    if (!Number.isFinite(priceValue) || priceValue < 0) nextErrors.price = t('validation.price');
    const durationValue = Number(duration);
    if (!Number.isInteger(durationValue) || durationValue < 1) nextErrors.duration = t('validation.duration');
    if (maxAgents.trim() !== '' && (!Number.isFinite(Number(maxAgents)) || Number(maxAgents) < 0)) nextErrors.maxAgents = t('validation.number');
    if (maxProperties.trim() !== '' && (!Number.isFinite(Number(maxProperties)) || Number(maxProperties) < 0)) nextErrors.maxProperties = t('validation.number');
    if (maxUsers.trim() !== '' && (!Number.isFinite(Number(maxUsers)) || Number(maxUsers) < 0)) nextErrors.maxUsers = t('validation.number');
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSaving(true);
    setSubmitError(null);
    const payload = {
      name: name.trim(),
      price: priceValue,
      max_agents: toLimit(maxAgents),
      max_properties: toLimit(maxProperties),
      max_users: toLimit(maxUsers),
      duration_months: durationValue,
      description: description.trim() || undefined,
      features: features.split('\n').map((item) => item.trim()).filter(Boolean),
      active,
      currency: plan?.currency ?? 'DZD',
    };
    try {
      if (plan) {
        await savePlan({ ...plan, ...payload, id: plan.id });
      } else {
        await createPlan(payload);
      }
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
      title={plan ? t('offers.editTitle') : t('offers.createTitle')}
      subtitle={t('offers.subtitle')}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            {t('common.cancel')}
          </Button>
          <Button onClick={submit} disabled={saving || (!plan && !ADMIN_CAPABILITIES.createPlan)}>
            {saving ? t('common.saving') : plan ? t('common.save') : t('offers.create')}
          </Button>
        </>
      }
    >
      {!plan && !ADMIN_CAPABILITIES.createPlan && (
        <Notice tone="warning" className="mb-4">
          {t('offers.capability')}
        </Notice>
      )}
      {submitError && (
        <Notice tone="error" role="alert" className="mb-4">
          {submitError}
        </Notice>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <AdminField label={t('offers.form.name')} htmlFor="offer-name" required error={errors.name} className="sm:col-span-2">
          <AdminInput id="offer-name" value={name} onChange={(event) => setName(event.target.value)} />
        </AdminField>
        <AdminField label={`${t('offers.form.price')} (${locale === 'ar' ? 'دج' : 'DZD'})`} htmlFor="offer-price" required error={errors.price}>
          <AdminInput id="offer-price" type="number" min={0} value={price} onChange={(event) => setPrice(event.target.value)} />
        </AdminField>
        <AdminField label={t('offers.form.duration')} htmlFor="offer-duration" required error={errors.duration} hint={t('offers.durationHint')}>
          <AdminInput id="offer-duration" type="number" min={1} value={duration} onChange={(event) => setDuration(event.target.value)} />
        </AdminField>
        <AdminField label={t('offers.form.maxUsers')} htmlFor="offer-users" error={errors.maxUsers} hint={t('offers.limitHint')}>
          <AdminInput id="offer-users" type="number" min={0} value={maxUsers} onChange={(event) => setMaxUsers(event.target.value)} placeholder={t('offers.unlimited')} />
        </AdminField>
        <AdminField label={t('offers.form.maxAgents')} htmlFor="offer-agents" error={errors.maxAgents} hint={t('offers.limitHint')}>
          <AdminInput id="offer-agents" type="number" min={0} value={maxAgents} onChange={(event) => setMaxAgents(event.target.value)} placeholder={t('offers.unlimited')} />
        </AdminField>
        <AdminField label={t('offers.form.maxProperties')} htmlFor="offer-properties" error={errors.maxProperties} hint={t('offers.limitHint')} className="sm:col-span-2">
          <AdminInput id="offer-properties" type="number" min={0} value={maxProperties} onChange={(event) => setMaxProperties(event.target.value)} placeholder={t('offers.unlimited')} />
        </AdminField>
        <AdminField label={t('offers.form.description')} htmlFor="offer-description" className="sm:col-span-2">
          <AdminTextarea id="offer-description" rows={2} value={description} onChange={(event) => setDescription(event.target.value)} />
        </AdminField>
        <AdminField label={t('offers.form.features')} htmlFor="offer-features" hint={t('offers.form.featuresHint')} className="sm:col-span-2">
          <AdminTextarea id="offer-features" rows={4} value={features} onChange={(event) => setFeatures(event.target.value)} placeholder={t('offers.form.featuresPlaceholder')} />
        </AdminField>
        <div className="sm:col-span-2">
          <AdminToggle
            id="offer-active"
            checked={active}
            onChange={setActive}
            label={t('offers.form.active')}
            description={t('offers.form.activeHint')}
          />
        </div>
      </div>
    </Modal>
  );
}
