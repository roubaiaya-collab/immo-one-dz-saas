import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import OverviewView from '@/components/admin/OverviewView';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'admin' });
  return { title: t('nav.overview') };
}

export default function AdminOverviewPage() {
  return <OverviewView />;
}
