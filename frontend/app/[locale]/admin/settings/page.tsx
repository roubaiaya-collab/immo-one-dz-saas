import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import SettingsView from '@/components/admin/SettingsView';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'admin' });
  return { title: t('nav.settings') };
}

export default function AdminSettingsPage() {
  return <SettingsView />;
}
