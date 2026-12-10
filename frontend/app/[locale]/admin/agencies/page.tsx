import type { Metadata } from 'next';
import { Suspense } from 'react';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import AgenciesView from '@/components/admin/AgenciesView';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'admin' });
  return { title: t('nav.agencies') };
}

export default function AdminAgenciesPage() {
  return (
    <Suspense fallback={<div className="h-40 animate-pulse rounded-xl bg-admin-line/30" />}>
      <AgenciesView />
    </Suspense>
  );
}
