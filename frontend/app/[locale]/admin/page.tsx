import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import DashboardView from '@/components/admin/DashboardView';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'admin' });
  return { title: t('nav.dashboard') };
}

export default function AdminDashboardPage() {
  return <DashboardView />;
}
