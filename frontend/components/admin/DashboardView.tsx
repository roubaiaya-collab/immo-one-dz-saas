'use client';

import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { getAdminAnalytics, listAllAgencies } from '@/lib/api/admin';
import type { AdminAnalytics, Agency } from '@/lib/api/types';
import { useErrorMessage } from '@/lib/i18n/useErrorMessage';
import { formatDate, formatMoney, initials } from '@/lib/utils';
import { AdminIcon } from './AdminIcon';
import { AdminPageHeader } from './AdminPageHeader';
import { AdminStatCard } from './AdminStatCard';
import { AdminEmpty, AdminPanel, AdminPanelBody, AdminPanelHeader } from './AdminPanel';
import { AdminStatusBadge } from './AdminStatusBadge';
import { BarChart, DonutChart } from './AdminCharts';
import { Notice } from '@/components/ui/Notice';
import { Button } from '@/components/ui/Button';

export default function DashboardView() {
  const t = useTranslations('admin');
  const locale = useLocale();
  const errorMessage = useErrorMessage();

  const [analytics, setAnalytics] = useState<AdminAnalytics | null>(null);
  const [agencies, setAgencies] = useState<Agency[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;
    Promise.all([getAdminAnalytics(), listAllAgencies()])
      .then(([stats, list]) => {
        if (cancelled) return;
        setError(null);
        setAnalytics(stats);
        setAgencies(list);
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

  const recent = (agencies ?? [])
    .slice()
    .sort((a, b) => (a.created_at < b.created_at ? 1 : -1))
    .slice(0, 5);

  const planSlices = (analytics?.plans ?? []).map((plan) => ({
    key: plan.key,
    label: plan.label,
    value: plan.value,
  }));

  return (
    <>
      <AdminPageHeader
        title={t('dashboard.title')}
        subtitle={t('dashboard.subtitle')}
        actions={
          <>
            <Link
              href="/admin/statistics"
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-admin-line bg-white px-3.5 text-[0.78rem] font-semibold text-admin-navy transition-colors hover:bg-admin-bg"
            >
              <AdminIcon name="chart" size={15} />
              {t('dashboard.statistics')}
            </Link>
            <Link
              href="/admin/agencies"
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-admin-navy px-3.5 text-[0.78rem] font-semibold text-white transition-colors hover:bg-admin-navy-hover"
            >
              <AdminIcon name="building" size={15} />
              {t('dashboard.manageAgencies')}
            </Link>
          </>
        }
      />

      {error && (
        <Notice tone="error" role="alert" className="mb-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{error}</span>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setError(null);
                setReloadToken((value) => value + 1);
              }}
            >
              {t('common.retry')}
            </Button>
          </div>
        </Notice>
      )}

      {analytics && !analytics.revenueAvailable && (
        <Notice tone="warning" className="mb-5">
          {t('dashboard.revenueNotice')}
        </Notice>
      )}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <AdminStatCard
          tone="gold"
          className="admin-anim-in"
          label={t('dashboard.cards.agencies')}
          value={analytics ? analytics.totals.agencies : '—'}
          hint={t('dashboard.cards.agenciesHint')}
          icon={<AdminIcon name="building" size={20} />}
        />
        <AdminStatCard
          tone="blue"
          className="admin-anim-in admin-anim-delay-1"
          label={t('dashboard.cards.active')}
          value={analytics ? analytics.totals.activeSubscriptions : '—'}
          hint={t('dashboard.cards.activeHint')}
          icon={<AdminIcon name="check" size={20} />}
        />
        <AdminStatCard
          tone="green"
          className="admin-anim-in admin-anim-delay-2"
          label={t('dashboard.cards.revenue')}
          value={analytics ? formatMoney(analytics.totals.revenue, locale) : '—'}
          hint={t('dashboard.cards.revenueHint')}
          icon={<AdminIcon name="wallet" size={20} />}
        />
        <AdminStatCard
          tone="pink"
          className="admin-anim-in admin-anim-delay-3"
          label={t('dashboard.cards.pending')}
          value={analytics ? analytics.totals.pending : '—'}
          hint={t('dashboard.cards.pendingHint')}
          icon={<AdminIcon name="alert" size={20} />}
        />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <AdminPanel className="admin-anim-in admin-anim-delay-1 lg:col-span-2">
          <AdminPanelHeader
            title={t('dashboard.growthTitle')}
            subtitle={t('dashboard.growthSubtitle')}
            actions={
              <span className="inline-flex items-center gap-1.5 rounded-full bg-admin-info px-2.5 py-1 text-[0.65rem] font-semibold text-admin-info-ink">
                <span className="h-1.5 w-1.5 rounded-full bg-admin-blue" aria-hidden="true" />
                {t('dashboard.lastMonths', { count: analytics?.growth.length ?? 8 })}
              </span>
            }
          />
          <AdminPanelBody>
            {analytics ? (
              <BarChart
                data={analytics.growth}
                locale={locale}
                tone="blue"
                label={t('dashboard.growthTitle')}
                formatValue={(value) => `${value} ${t('units.agencies')}`}
              />
            ) : (
              <div className="h-[13rem] animate-pulse rounded-lg bg-admin-line/40" />
            )}
          </AdminPanelBody>
        </AdminPanel>

        <AdminPanel className="admin-anim-in admin-anim-delay-2">
          <AdminPanelHeader title={t('dashboard.plansTitle')} subtitle={t('dashboard.plansSubtitle')} />
          <AdminPanelBody>
            {analytics ? (
              <DonutChart
                data={planSlices}
                locale={locale}
                centerLabel={t('units.agencies')}
                className="justify-center"
              />
            ) : (
              <div className="mx-auto h-40 w-40 animate-pulse rounded-full bg-admin-line/40" />
            )}
          </AdminPanelBody>
        </AdminPanel>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <AdminPanel className="admin-anim-in admin-anim-delay-2 lg:col-span-2">
          <AdminPanelHeader
            title={t('dashboard.recentTitle')}
            subtitle={t('dashboard.recentSubtitle')}
            actions={
              <Link href="/admin/agencies" className="inline-flex items-center gap-1 text-[0.72rem] font-semibold text-admin-gold-ink hover:underline">
                {t('dashboard.viewAll')}
                <AdminIcon name="arrow-right" size={13} className="rtl:rotate-180" />
              </Link>
            }
          />
          <div className="admin-scroll overflow-x-auto">
            {agencies === null ? (
              <div className="space-y-2 p-4">
                {Array.from({ length: 4 }).map((_, index) => (
                  <div key={index} className="h-10 animate-pulse rounded-lg bg-admin-line/40" />
                ))}
              </div>
            ) : recent.length === 0 ? (
              <AdminEmpty title={t('dashboard.recentEmpty')} />
            ) : (
              <table className="w-full min-w-[34rem] border-collapse text-start text-[0.78rem]">
                <thead>
                  <tr className="border-b border-admin-line bg-admin-gold-soft text-[0.64rem] uppercase tracking-[0.07em] text-admin-navy">
                    <th scope="col" className="px-4 py-2.5 text-start font-bold">{t('agencies.col.name')}</th>
                    <th scope="col" className="px-4 py-2.5 text-start font-bold">{t('agencies.col.city')}</th>
                    <th scope="col" className="px-4 py-2.5 text-start font-bold">{t('agencies.col.plan')}</th>
                    <th scope="col" className="px-4 py-2.5 text-start font-bold">{t('agencies.col.status')}</th>
                    <th scope="col" className="px-4 py-2.5 text-start font-bold">{t('agencies.col.created')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-admin-line/70">
                  {recent.map((agency) => (
                    <tr key={agency.id} className="hover:bg-admin-bg/70">
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2.5">
                          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-admin-navy text-[0.6rem] font-bold text-admin-gold">
                            {initials(agency.name)}
                          </span>
                          <span className="font-semibold text-admin-navy">{agency.name}</span>
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-admin-muted">{agency.city}</td>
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

        <AdminPanel className="admin-anim-in admin-anim-delay-3">
          <AdminPanelHeader title={t('dashboard.quickTitle')} subtitle={t('dashboard.quickSubtitle')} />
          <AdminPanelBody className="space-y-2.5">
            <Link
              href="/admin/agencies"
              className="flex items-center gap-3 rounded-lg border border-admin-line bg-admin-bg/50 px-3.5 py-3 transition-colors hover:border-admin-gold/50 hover:bg-admin-gold-soft/50"
            >
              <span className="grid h-9 w-9 place-items-center rounded-lg bg-admin-navy text-admin-gold">
                <AdminIcon name="building" size={17} />
              </span>
              <span className="min-w-0">
                <span className="block text-[0.8rem] font-semibold text-admin-navy">{t('dashboard.quickAgencies')}</span>
                <span className="block text-[0.66rem] text-admin-muted">{t('dashboard.quickAgenciesHint')}</span>
              </span>
              <AdminIcon name="arrow-right" size={15} className="ms-auto text-admin-muted rtl:rotate-180" />
            </Link>
            <Link
              href="/admin/subscriptions"
              className="flex items-center gap-3 rounded-lg border border-admin-line bg-admin-bg/50 px-3.5 py-3 transition-colors hover:border-admin-gold/50 hover:bg-admin-gold-soft/50"
            >
              <span className="grid h-9 w-9 place-items-center rounded-lg bg-admin-gold-soft text-admin-gold-ink">
                <AdminIcon name="card" size={17} />
              </span>
              <span className="min-w-0">
                <span className="block text-[0.8rem] font-semibold text-admin-navy">{t('dashboard.quickSubscriptions')}</span>
                <span className="block text-[0.66rem] text-admin-muted">{t('dashboard.quickSubscriptionsHint')}</span>
              </span>
              <AdminIcon name="arrow-right" size={15} className="ms-auto text-admin-muted rtl:rotate-180" />
            </Link>
            <Link
              href="/admin/settings"
              className="flex items-center gap-3 rounded-lg border border-admin-line bg-admin-bg/50 px-3.5 py-3 transition-colors hover:border-admin-gold/50 hover:bg-admin-gold-soft/50"
            >
              <span className="grid h-9 w-9 place-items-center rounded-lg bg-white text-admin-navy ring-1 ring-admin-line">
                <AdminIcon name="settings" size={17} />
              </span>
              <span className="min-w-0">
                <span className="block text-[0.8rem] font-semibold text-admin-navy">{t('dashboard.quickSettings')}</span>
                <span className="block text-[0.66rem] text-admin-muted">{t('dashboard.quickSettingsHint')}</span>
              </span>
              <AdminIcon name="arrow-right" size={15} className="ms-auto text-admin-muted rtl:rotate-180" />
            </Link>
          </AdminPanelBody>
        </AdminPanel>
      </div>
    </>
  );
}
