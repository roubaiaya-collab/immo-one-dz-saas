'use client';

import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { getAdminAnalytics } from '@/lib/api/admin';
import type { AdminAnalytics } from '@/lib/api/types';
import { useErrorMessage } from '@/lib/i18n/useErrorMessage';
import { formatMoney } from '@/lib/utils';
import { AdminIcon } from './AdminIcon';
import { AdminPageHeader } from './AdminPageHeader';
import { AdminStatCard } from './AdminStatCard';
import { AdminPanel, AdminPanelBody, AdminPanelHeader } from './AdminPanel';
import { BarChart, DonutChart, ProgressList } from './AdminCharts';
import { Notice } from '@/components/ui/Notice';
import { Button } from '@/components/ui/Button';

export default function StatisticsView() {
  const t = useTranslations('admin');
  const locale = useLocale();
  const errorMessage = useErrorMessage();

  const [analytics, setAnalytics] = useState<AdminAnalytics | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;
    getAdminAnalytics()
      .then((stats) => {
        if (cancelled) return;
        setError(null);
        setAnalytics(stats);
      })
      .catch((err) => {
        if (!cancelled) setError(errorMessage(err));
      });
    return () => {
      cancelled = true;
    };
  }, [errorMessage, reloadToken]);

  const planSlices = (analytics?.plans ?? []).map((plan) => ({
    key: plan.key,
    label: plan.label,
    value: plan.value,
  }));

  const statusItems = (analytics?.subscriptionStatus ?? []).map((status) => ({
    key: status.key,
    label: t(`status.${status.key}`),
    value: status.value,
    color:
      status.key === 'active'
        ? 'var(--color-admin-success-ink)'
        : status.key === 'pending'
          ? 'var(--color-admin-warning-ink)'
          : status.key === 'expired'
            ? 'var(--color-admin-neutral-ink)'
            : 'var(--color-admin-danger-ink)',
  }));

  return (
    <>
      <AdminPageHeader title={t('statistics.title')} subtitle={t('statistics.subtitle')} />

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

      {analytics && (!analytics.revenueAvailable || !analytics.subscriptionsAvailable) && (
        <Notice tone="warning" className="mb-5">
          {t('statistics.integrationNotice')}
        </Notice>
      )}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <AdminStatCard
          tone="gold"
          className="admin-anim-in"
          label={t('statistics.cards.agencies')}
          value={analytics ? analytics.totals.agencies : '—'}
          hint={t('statistics.cards.agenciesHint')}
          icon={<AdminIcon name="building" size={20} />}
        />
        <AdminStatCard
          tone="blue"
          className="admin-anim-in admin-anim-delay-1"
          label={t('statistics.cards.active')}
          value={analytics ? analytics.totals.activeSubscriptions : '—'}
          hint={t('statistics.cards.activeHint')}
          icon={<AdminIcon name="check" size={20} />}
        />
        <AdminStatCard
          tone="green"
          className="admin-anim-in admin-anim-delay-2"
          label={t('statistics.cards.revenue')}
          value={analytics ? formatMoney(analytics.totals.revenue, locale) : '—'}
          hint={t('statistics.cards.revenueHint')}
          icon={<AdminIcon name="wallet" size={20} />}
        />
        <AdminStatCard
          tone="pink"
          className="admin-anim-in admin-anim-delay-3"
          label={t('statistics.cards.pending')}
          value={analytics ? analytics.totals.pending : '—'}
          hint={t('statistics.cards.pendingHint')}
          icon={<AdminIcon name="alert" size={20} />}
        />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <AdminPanel className="admin-anim-in admin-anim-delay-1 lg:col-span-2">
          <AdminPanelHeader
            title={t('statistics.revenueTitle')}
            subtitle={t('statistics.revenueSubtitle')}
            actions={
              <span className="inline-flex items-center gap-1.5 rounded-full bg-admin-purple/10 px-2.5 py-1 text-[0.65rem] font-semibold text-admin-purple">
                <span className="h-1.5 w-1.5 rounded-full bg-admin-purple" aria-hidden="true" />
                DZD
              </span>
            }
          />
          <AdminPanelBody>
            {analytics ? (
              <BarChart
                data={analytics.revenue}
                locale={locale}
                tone="purple"
                label={t('statistics.revenueTitle')}
                formatValue={(value) => (value >= 1000 ? `${Math.round(value / 1000)}k` : String(value))}
              />
            ) : (
              <div className="h-[13rem] animate-pulse rounded-lg bg-admin-line/40" />
            )}
            <p className="mt-3 text-[0.65rem] leading-relaxed text-admin-muted">{t('statistics.revenueNote')}</p>
          </AdminPanelBody>
        </AdminPanel>

        <AdminPanel className="admin-anim-in admin-anim-delay-2">
          <AdminPanelHeader title={t('statistics.plansTitle')} subtitle={t('statistics.plansSubtitle')} />
          <AdminPanelBody>
            {analytics ? (
              <DonutChart data={planSlices} locale={locale} centerLabel={t('units.agencies')} className="justify-center" />
            ) : (
              <div className="mx-auto h-40 w-40 animate-pulse rounded-full bg-admin-line/40" />
            )}
          </AdminPanelBody>
        </AdminPanel>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <AdminPanel className="admin-anim-in admin-anim-delay-2">
          <AdminPanelHeader title={t('statistics.statusTitle')} subtitle={t('statistics.statusSubtitle')} />
          <AdminPanelBody>
            {analytics ? <ProgressList items={statusItems} /> : <div className="h-40 animate-pulse rounded-lg bg-admin-line/40" />}
          </AdminPanelBody>
        </AdminPanel>

        <AdminPanel className="admin-anim-in admin-anim-delay-3">
          <AdminPanelHeader title={t('statistics.growthTitle')} subtitle={t('statistics.growthSubtitle')} />
          <AdminPanelBody>
            {analytics ? (
              <BarChart
                data={analytics.growth}
                locale={locale}
                tone="blue"
                label={t('statistics.growthTitle')}
                formatValue={(value) => `${value}`}
                height={150}
              />
            ) : (
              <div className="h-[10rem] animate-pulse rounded-lg bg-admin-line/40" />
            )}
          </AdminPanelBody>
        </AdminPanel>
      </div>
    </>
  );
}
