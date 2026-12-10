'use client';

import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';

export default function NotFound() {
  const t = useTranslations('notFound');

  return (
    <main className="grid min-h-screen place-items-center px-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 text-center shadow-lg">
        <p className="text-5xl font-black text-brand">404</p>
        <h1 className="mt-3 text-xl font-bold text-brand">{t('title')}</h1>
        <p className="mt-2 text-sm text-muted">{t('description')}</p>
        <Link
          href="/login"
          className="mt-6 inline-block rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-soft"
        >
          {t('back')}
        </Link>
      </div>
    </main>
  );
}
