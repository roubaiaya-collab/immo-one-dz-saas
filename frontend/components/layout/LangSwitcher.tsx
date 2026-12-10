'use client';
import { useLocale } from 'next-intl';
import { usePathname, useRouter } from '@/i18n/navigation';

export default function LangSwitcher() {
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const options = [
    { code: 'en', label: 'EN' },
    { code: 'fr', label: 'FR' },
    { code: 'ar', label: 'ع' },
  ] as const;

  return (
    <div
      className="inline-flex items-center rounded-full border border-white/20 bg-white/10 p-1 shadow-lg shadow-brand-ink/10 backdrop-blur-md"
      role="group"
      aria-label="Language"
    >
      {options.map((option) => {
        const active = locale === option.code;
        return (
          <button
            key={option.code}
            type="button"
            onClick={() => router.replace(pathname, { locale: option.code })}
            aria-label={option.code === 'ar' ? 'العربية' : option.code === 'fr' ? 'Français' : 'English'}
            aria-pressed={active}
            className={`grid h-8 min-w-8 place-items-center rounded-full px-2.5 text-xs font-bold transition-all duration-200 focus-visible:outline-offset-2 ${
              active
                ? 'bg-accent text-brand shadow-sm'
                : 'text-white/75 hover:bg-white/10 hover:text-white'
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
