"use client";

/**
 * Sélecteur de langue FR / AR.
 *
 * Composant de présentation : la persistance du cookie et le rafraîchissement
 * serveur appartiennent au provider, source unique de vérité.
 *
 * Accessibilité : boutons natifs (Tab, Entrée, Espace), `aria-pressed`, nom
 * accessible en autonyme, `lang` par option, focus visible explicite.
 * Aucun `useId` : les identifiants dérivés de l'arbre React sont fragiles dans
 * cette pile (diagnostic d'hydratation), et aucun libellé n'en a besoin.
 */

import { LANGUAGES, type Language } from "@/lib/i18n/language";
import {
  LANGUAGE_NAMES,
  LANGUAGE_SHORT,
} from "@/lib/i18n/app-shell";
import { useAppLanguage } from "./AppLanguageProvider";

export type LanguageSelectorProps = {
  /** `compact` : pastilles FR/AR d'en-tête. `full` : deux boutons pleine largeur. */
  variant?: "compact" | "full";
  className?: string;
};

function classes(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

export function LanguageSelector({
  variant = "compact",
  className = "",
}: LanguageSelectorProps) {
  const { language, shell, setLanguage } = useAppLanguage();

  const container =
    variant === "compact"
      ? "inline-flex items-center gap-1 rounded-full border border-current/30 p-0.5"
      : "grid w-full grid-cols-2 gap-2";

  const size =
    variant === "compact"
      ? "min-h-9 min-w-9 px-3 text-[11px]"
      : "min-h-11 w-full px-4 text-sm";

  return (
    <div
      role="group"
      aria-label={shell.language.groupLabel}
      data-testid={`app-language-selector-${variant}`}
      className={classes(container, className)}
    >
      {LANGUAGES.map((code: Language) => {
        const selected = language === code;

        return (
          <button
            key={code}
            type="button"
            lang={code}
            aria-pressed={selected}
            aria-label={LANGUAGE_NAMES[code]}
            title={LANGUAGE_NAMES[code]}
            onClick={() => setLanguage(code)}
            data-testid={`app-language-option-${variant}-${code}`}
            className={classes(
              "inline-flex items-center justify-center rounded-full border border-transparent",
              "transition focus-visible:outline-2 focus-visible:outline-offset-2",
              "focus-visible:outline-current",
              size,
              selected
                ? "bg-current/15 font-bold ring-1 ring-current"
                : "font-medium hover:bg-current/10",
            )}
          >
            {variant === "compact" ? LANGUAGE_SHORT[code] : LANGUAGE_NAMES[code]}
          </button>
        );
      })}
    </div>
  );
}
