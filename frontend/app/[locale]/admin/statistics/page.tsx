import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import StatisticsView from '@/components/admin/StatisticsView';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'admin' });
  return { title: t('nav.statistics') };
}

export default function AdminStatisticsPage() {
  return <StatisticsView />;
}
