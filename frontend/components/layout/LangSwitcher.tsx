'use client';
import { useLocale } from 'next-intl';
import { usePathname, useRouter } from '@/i18n/navigation';

const OPTIONS = [
  { code: 'en', label: 'EN', name: 'English' },
  { code: 'fr', label: 'FR', name: 'Français' },
  { code: 'ar', label: 'ع', name: 'العربية' },
] as const;

export default function LangSwitcher() {
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();

  return (
    <div
      className="inline-flex items-center gap-0.5 rounded-full border border-brand/10 bg-white/80 p-1 shadow-sm backdrop-blur"
      role="group"
      aria-label="Language"
    >
      {OPTIONS.map((option) => {
        const active = locale === option.code;
        return (
          <button
            key={option.code}
            type="button"
            onClick={() => router.replace(pathname, { locale: option.code })}
            aria-label={option.name}
            aria-pressed={active}
            lang={option.code}
            className={`inline-flex h-8 min-w-8 items-center justify-center rounded-full px-2.5 text-[0.68rem] font-semibold tracking-[0.04em] transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
              active
                ? 'bg-brand text-white shadow-sm'
                : 'text-brand/55 hover:bg-surface hover:text-brand'
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
