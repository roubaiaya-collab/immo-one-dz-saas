"use client";

import { cn } from "./cn";
import { LANDING_LANGUAGES, type LandingLanguage } from "./content";
import { useLandingLanguage } from "./LandingLanguageContext";

type Props = {
  variant?: "desktop" | "mobile";
  className?: string;
};

const SHORT_LABELS: Record<LandingLanguage, string> = {
  fr: "FR",
  ar: "AR",
};

export function LanguageSwitcher({
  variant = "desktop",
  className,
}: Props) {
  const { language, content, setLanguage } = useLandingLanguage();
  const { header } = content;
  const compact = variant === "desktop";

  return (
    <div
      role="group"
      aria-label={header.language}
      data-testid={`language-switcher-${variant}`}
      className={cn(
        compact
          ? "inline-flex items-center rounded-full border border-brand/15 bg-white/60 p-0.5"
          : "grid grid-cols-2 gap-2",
        className,
      )}
    >
      {LANDING_LANGUAGES.map((code) => {
        const selected = language === code;
        return (
          <button
            key={code}
            type="button"
            data-testid={`language-option-${variant}-${code}`}
            lang={code}
            aria-pressed={selected}
            aria-label={header.languageNames[code]}
            title={header.languageNames[code]}
            onClick={() => setLanguage(code)}
            className={cn(
              compact
                ? "min-h-8 rounded-full px-2.5 text-[0.72rem] font-semibold leading-none transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                : "min-h-11 rounded-xl border px-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
              selected
                ? compact
                  ? "bg-brand text-white shadow-sm"
                  : "border-brand bg-brand text-white"
                : compact
                  ? "text-brand/70 hover:text-brand"
                  : "border-brand/15 bg-white/60 text-brand/80 hover:bg-white hover:text-brand",
            )}
          >
            {compact ? SHORT_LABELS[code] : header.languageNames[code]}
          </button>
        );
      })}
    </div>
  );
}
