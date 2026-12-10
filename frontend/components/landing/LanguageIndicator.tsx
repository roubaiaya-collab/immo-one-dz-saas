'use client';

import { useLocale, useTranslations } from 'next-intl';
import { usePathname, useRouter } from '@/i18n/navigation';
import { cn } from '@/lib/utils';

const LOCALES = [
  { code: 'fr', label: 'FR', name: 'Français' },
  { code: 'ar', label: 'AR', name: 'العربية' },
  { code: 'en', label: 'EN', name: 'English' },
] as const;

type Props = {
  className?: string;
  variant?: 'compact' | 'footer';
};

export function LanguageIndicator({ className, variant = 'compact' }: Props) {
  const t = useTranslations('landing.header');
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const isFooter = variant === 'footer';

  function switchTo(code: (typeof LOCALES)[number]['code']) {
    if (code === locale) return;
    const search = typeof window === 'undefined' ? '' : window.location.search;
    const hash = typeof window === 'undefined' ? '' : window.location.hash;
    router.replace(`${pathname}${search}${hash}`, { locale: code });
  }

  return (
    <div
      className={cn(
        isFooter ? 'inline-flex items-center gap-2' : 'inline-flex items-center gap-1 rounded-full border border-brand/10 bg-white/60 p-1',
        className,
      )}
      role="group"
      aria-label={t('language')}
    >
      {LOCALES.map((option) => {
        const active = locale === option.code;
        return (
          <button
            key={option.code}
            type="button"
            lang={option.code}
            title={option.name}
            aria-label={option.name}
            aria-pressed={active}
            onClick={() => switchTo(option.code)}
            className={cn(
              'rounded-full font-semibold tracking-wide transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
              isFooter
                ? cn('text-sm', active ? 'text-accent-ink underline decoration-accent/60 decoration-2 underline-offset-4' : 'text-brand/60 hover:text-brand')
                : cn('text-[0.68rem]', active ? 'bg-brand px-2.5 py-1 text-white shadow-sm' : 'px-2 py-1 text-brand/60 hover:bg-white hover:text-brand'),
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
