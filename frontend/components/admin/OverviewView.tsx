'use client';

import { useCallback, useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import {
  ADMIN_CAPABILITIES,
  agencyAction,
  getPlatformCounts,
  getSubscriptionSummary,
  listAgencies,
  listAllAgencies,
  listPlans,
  type AgencyAction,
} from '@/lib/api/admin';
import type { Agency, Plan, PlatformCounts, SubscriptionSummary } from '@/lib/api/types';
import { useErrorMessage } from '@/lib/i18n/useErrorMessage';
import { formatDate, formatMoney, initials } from '@/lib/utils';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Notice } from '@/components/ui/Notice';
import { Button } from '@/components/ui/Button';
import { AdminIcon } from './AdminIcon';
import { AdminPageHeader } from './AdminPageHeader';
import { AdminStatCard } from './AdminStatCard';
import { AdminEmpty, AdminPanel, AdminPanelBody, AdminPanelHeader } from './AdminPanel';
import { AdminStatusBadge } from './AdminStatusBadge';

type PendingAction = { agency: Agency; action: Extract<AgencyAction, 'approve' | 'reject'> };

export default function OverviewView() {
  const t = useTranslations('admin');
  const locale = useLocale();
  const errorMessage = useErrorMessage();

  const [counts, setCounts] = useState<PlatformCounts | null>(null);
  const [pending, setPending] = useState<Agency[] | null>(null);
  const [plans, setPlans] = useState<Plan[] | null>(null);
  const [recent, setRecent] = useState<Agency[] | null>(null);
  const [summary, setSummary] = useState<SubscriptionSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<PendingAction | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      getPlatformCounts(),
      listAgencies('pending'),
      listPlans(),
      listAllAgencies(),
      getSubscriptionSummary().catch(() => null),
    ])
      .then(([platformCounts, pendingList, planList, allAgencies, subscriptionSummary]) => {
        if (cancelled) return;
        setError(null);
        setCounts(platformCounts);
        setPending(pendingList);
        setPlans(planList);
        setRecent([...allAgencies].sort((a, b) => (a.created_at < b.created_at ? 1 : -1)).slice(0, 6));
        setSummary(subscriptionSummary);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(errorMessage(err));
        setPending([]);
        setPlans([]);
        setRecent([]);
      });
    return () => {
      cancelled = true;
    };
  }, [errorMessage, reloadToken]);

  const runAction = useCallback(async () => {
    if (!confirm) return;
    setBusy(true);
    try {
      await agencyAction(confirm.agency.id, confirm.action);
      setFeedback(t(confirm.action === 'approve' ? 'overview.approved' : 'overview.rejected', { name: confirm.agency.name }));
      setConfirm(null);
      setReloadToken((value) => value + 1);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }, [confirm, errorMessage, t]);

  function limitLabel(value: number | null | undefined) {
    return value === null || value === undefined ? t('offers.unlimited') : String(value);
  }

  return (
    <>
      <AdminPageHeader
        title={t('overview.title')}
        subtitle={t('overview.subtitle')}
        actions={
          <Link
            href="/admin/agencies"
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-admin-navy px-3.5 text-[0.78rem] font-semibold text-white transition-colors hover:bg-admin-navy-hover"
          >
            <AdminIcon name="building" size={15} />
            {t('overview.manageAgencies')}
          </Link>
        }
      />

      {error && (
        <Notice tone="error" role="alert" className="mb-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{error}</span>
            <Button size="sm" variant="secondary" onClick={() => setReloadToken((value) => value + 1)}>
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

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <AdminStatCard
          tone="blue"
          label={t('counts.total')}
          value={counts ? counts.total : '—'}
          icon={<AdminIcon name="building" size={20} />}
        />
        <AdminStatCard
          tone="gold"
          label={t('counts.pending')}
          value={counts ? counts.pending : '—'}
          icon={<AdminIcon name="alert" size={20} />}
        />
        <AdminStatCard
          tone="green"
          label={t('counts.active')}
          value={counts ? counts.active : '—'}
          icon={<AdminIcon name="check" size={20} />}
        />
        <AdminStatCard
          tone="pink"
          label={t('counts.suspended')}
          value={counts ? counts.suspended : '—'}
          icon={<AdminIcon name="lock" size={20} />}
        />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <AdminPanel className="lg:col-span-2">
          <AdminPanelHeader
            title={t('overview.queue')}
            subtitle={t('overview.queueSubtitle', { count: pending?.length ?? 0 })}
            actions={
              <Link href="/admin/agencies?status=pending" className="text-[0.72rem] font-semibold text-admin-gold-ink hover:underline">
                {t('overview.viewAll')}
              </Link>
            }
          />
          {pending === null ? (
            <AdminPanelBody className="space-y-2">
              {Array.from({ length: 3 }).map((_, index) => (
                <div key={index} className="h-14 animate-pulse rounded-lg bg-admin-line/40" />
              ))}
            </AdminPanelBody>
          ) : pending.length === 0 ? (
            <AdminEmpty title={t('overview.noPending')} description={t('overview.noPendingHint')} />
          ) : (
            <ul className="divide-y divide-admin-line/70">
              {pending.slice(0, 6).map((agency) => (
                <li key={agency.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-admin-gold-soft text-[0.65rem] font-bold text-admin-gold-ink">
                      {initials(agency.name)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[0.82rem] font-semibold text-admin-navy">{agency.name}</p>
                      <p className="truncate text-[0.68rem] text-admin-muted">
                        {agency.city} · {formatDate(agency.created_at, locale)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirm({ agency, action: 'reject' })}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-admin-line px-2.5 text-[0.7rem] font-semibold text-admin-danger-ink transition-colors hover:border-admin-danger-ink/30 hover:bg-admin-danger"
                    >
                      <AdminIcon name="close" size={13} />
                      {t('action.reject')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirm({ agency, action: 'approve' })}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-admin-navy px-2.5 text-[0.7rem] font-semibold text-white transition-colors hover:bg-admin-navy-hover"
                    >
                      <AdminIcon name="check" size={13} />
                      {t('action.approve')}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </AdminPanel>

        <AdminPanel>
          <AdminPanelHeader
            title={t('overview.plans')}
            subtitle={t('overview.plansSubtitle')}
            actions={
              <Link href="/admin/subscriptions?tab=offers" className="text-[0.72rem] font-semibold text-admin-gold-ink hover:underline">
                {t('overview.managePlans')}
              </Link>
            }
          />
          <AdminPanelBody className="space-y-2.5">
            {plans === null ? (
              Array.from({ length: 3 }).map((_, index) => <div key={index} className="h-16 animate-pulse rounded-lg bg-admin-line/40" />)
            ) : plans.length === 0 ? (
              <AdminEmpty title={t('offers.empty')} />
            ) : (
              plans.map((plan) => (
                <div key={plan.id} className="rounded-lg border border-admin-line bg-admin-bg/50 px-3.5 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[0.8rem] font-bold text-admin-navy">{plan.name}</p>
                    <p className="text-[0.78rem] font-bold text-admin-gold-ink">{formatMoney(plan.price, locale)}</p>
                  </div>
                  <p className="mt-1 text-[0.65rem] text-admin-muted">
                    {t('offers.agents')}: {limitLabel(plan.max_agents)} · {t('offers.properties')}: {limitLabel(plan.max_properties)}
                  </p>
                </div>
              ))
            )}
          </AdminPanelBody>
        </AdminPanel>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <AdminPanel className="lg:col-span-2">
          <AdminPanelHeader
            title={t('overview.recent')}
            subtitle={t('overview.recentSubtitle')}
            actions={
              <Link href="/admin/agencies" className="text-[0.72rem] font-semibold text-admin-gold-ink hover:underline">
                {t('overview.viewAll')}
              </Link>
            }
          />
          <div className="admin-scroll overflow-x-auto">
            {recent === null ? (
              <AdminPanelBody className="space-y-2">
                {Array.from({ length: 4 }).map((_, index) => (
                  <div key={index} className="h-9 animate-pulse rounded-lg bg-admin-line/40" />
                ))}
              </AdminPanelBody>
            ) : recent.length === 0 ? (
              <AdminEmpty title={t('agencies.empty.title')} description={t('agencies.empty.description')} />
            ) : (
              <table className="w-full min-w-[32rem] border-collapse text-start text-[0.78rem]">
                <thead>
                  <tr className="border-b border-admin-line bg-admin-gold-soft text-[0.62rem] uppercase tracking-[0.07em] text-admin-navy">
                    <th scope="col" className="px-4 py-2.5 text-start font-bold">{t('agencies.col.name')}</th>
                    <th scope="col" className="px-4 py-2.5 text-start font-bold">{t('agencies.col.plan')}</th>
                    <th scope="col" className="px-4 py-2.5 text-start font-bold">{t('agencies.col.status')}</th>
                    <th scope="col" className="px-4 py-2.5 text-start font-bold">{t('agencies.col.created')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-admin-line/70">
                  {recent.map((agency) => (
                    <tr key={agency.id} className="hover:bg-admin-bg/70">
                      <td className="px-4 py-2.5">
                        <p className="font-semibold text-admin-navy">{agency.name}</p>
                        <p className="text-[0.65rem] text-admin-muted">{agency.city}</p>
                      </td>
                      <td className="px-4 py-2.5 text-admin-ink">{agency.plan ?? t('agencies.noPlan')}</td>
                      <td className="px-4 py-2.5">
                        <AdminStatusBadge status={agency.status}>{t(`status.${agency.status}`)}</AdminStatusBadge>
                      </td>
                      <td className="px-4 py-2.5 text-admin-muted">{formatDate(agency.created_at, locale)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </AdminPanel>

        <AdminPanel>
          <AdminPanelHeader title={t('overview.system')} subtitle={t('overview.systemSubtitle')} />
          <AdminPanelBody className="space-y-2.5">
            <div className="flex items-center justify-between gap-2 rounded-lg border border-admin-line bg-admin-bg/50 px-3 py-2.5">
              <span className="text-[0.75rem] font-medium text-admin-ink">{t('overview.services.agencies')}</span>
              <span className="inline-flex items-center gap-1 rounded-full border border-admin-success-ink/25 bg-admin-success px-2 py-0.5 text-[0.6rem] font-bold text-admin-success-ink">
                <span className="h-1.5 w-1.5 rounded-full bg-admin-success-ink" aria-hidden="true" />
                {t('overview.services.live')}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 rounded-lg border border-admin-line bg-admin-bg/50 px-3 py-2.5">
              <span className="text-[0.75rem] font-medium text-admin-ink">{t('overview.services.plans')}</span>
              <span className="inline-flex items-center gap-1 rounded-full border border-admin-success-ink/25 bg-admin-success px-2 py-0.5 text-[0.6rem] font-bold text-admin-success-ink">
                <span className="h-1.5 w-1.5 rounded-full bg-admin-success-ink" aria-hidden="true" />
                {t('overview.services.live')}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 rounded-lg border border-admin-line bg-admin-bg/50 px-3 py-2.5">
              <span className="text-[0.75rem] font-medium text-admin-ink">{t('overview.services.subscriptions')}</span>
              <span className="inline-flex items-center gap-1 rounded-full border border-admin-warning-ink/25 bg-admin-warning px-2 py-0.5 text-[0.6rem] font-bold text-admin-warning-ink">
                <span className="h-1.5 w-1.5 rounded-full bg-admin-warning-ink" aria-hidden="true" />
                {ADMIN_CAPABILITIES.manageSubscriptions ? t('overview.services.demo') : t('overview.services.required')}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 rounded-lg border border-admin-line bg-admin-bg/50 px-3 py-2.5">
              <span className="text-[0.75rem] font-medium text-admin-ink">{t('overview.services.settings')}</span>
              <span className="inline-flex items-center gap-1 rounded-full border border-admin-warning-ink/25 bg-admin-warning px-2 py-0.5 text-[0.6rem] font-bold text-admin-warning-ink">
                <span className="h-1.5 w-1.5 rounded-full bg-admin-warning-ink" aria-hidden="true" />
                {t('overview.services.local')}
              </span>
            </div>
            {summary && (
              <div className="rounded-lg border border-dashed border-admin-line bg-white px-3 py-2.5">
                <p className="text-[0.65rem] leading-relaxed text-admin-muted">
                  {t('overview.services.summary', {
                    active: summary.active,
                    total: summary.total,
                    revenue: formatMoney(summary.monthlyRevenue, locale),
                  })}
                </p>
              </div>
            )}
          </AdminPanelBody>
        </AdminPanel>
      </div>

      <ConfirmDialog
        open={confirm !== null}
        title={t('overview.confirmTitle')}
        description={
          confirm
            ? t(confirm.action === 'approve' ? 'overview.confirmApprove' : 'overview.confirmReject', { name: confirm.agency.name })
            : undefined
        }
        confirmLabel={t(confirm?.action === 'reject' ? 'action.reject' : 'action.approve')}
        cancelLabel={t('common.cancel')}
        tone={confirm?.action === 'reject' ? 'danger' : 'primary'}
        busy={busy}
        onConfirm={runAction}
        onCancel={() => setConfirm(null)}
      />
    </>
  );
}
