/**
 * Formatage déterministe des dates, nombres, montants et pourcentages.
 *
 * Trois sémantiques de date, à ne jamais mélanger :
 *
 * 1. `formatDateKey`     — clé `YYYY-MM-DD` (jour calendaire sans heure).
 *                          Construite **et** formatée en UTC : aucun décalage
 *                          possible, quel que soit le fuseau du runtime.
 * 2. `formatLocalDate`   — `Date` issue d'une grille locale (startOfWeek/addDays).
 *                          Aucun `timeZone` : on lit les composants locaux,
 *                          comme le fait déjà `dateKey()` dans les calendriers.
 * 3. `formatDateTime`    — instant réel (ISO avec heure, timestamp).
 *                          Fuseau métier explicite : `Africa/Algiers`.
 *
 * `parseDateKey` conserve exactement la sémantique historique
 * (`new Date(\`${value}T00:00:00\`)`, minuit local) utilisée par les grilles de
 * visites et le calendrier agent.
 *
 * Interdits : `new Date("YYYY-MM-DD")` (parsing UTC) combiné à un formateur
 * local, et `parseDateKey(...)` combiné à un `timeZone` explicite.
 */

import type { Language } from "./language";

/** Locale de formatage par langue (l'arabe algérien fournit « جانفي »). */
export const LOCALES: Record<Language, string> = {
  fr: "fr-DZ",
  ar: "ar-DZ",
};

/** Fuseau métier unique, indépendant de la machine de build ou du navigateur. */
export const BUSINESS_TIME_ZONE = "Africa/Algiers";

const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function toDate(value: Date | string): Date {
  return typeof value === "string" ? new Date(value) : value;
}

/** Nombre localisé, chiffres latins imposés. */
export function formatNumber(
  language: Language,
  value: number,
  options: Intl.NumberFormatOptions = {},
): string {
  return new Intl.NumberFormat(LOCALES[language], {
    ...options,
    numberingSystem: "latn",
  }).format(value);
}

/**
 * Jour calendaire à partir d'une clé `YYYY-MM-DD`.
 *
 * Construction en UTC + formatage en UTC : le jour affiché est toujours celui
 * de la clé, y compris sur une machine à l'est d'Alger (où une date construite
 * à minuit local serait affichée la veille).
 */
export function formatDateKey(
  language: Language,
  key: string,
  options: Intl.DateTimeFormatOptions = {},
): string {
  if (!DATE_KEY_PATTERN.test(key)) return key;

  const [year, month, day] = key.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  return new Intl.DateTimeFormat(LOCALES[language], {
    ...options,
    numberingSystem: "latn",
    timeZone: "UTC",
  }).format(date);
}

/** `Date` locale (grille calendaire) : mêmes composants locaux, aucun fuseau. */
export function formatLocalDate(
  language: Language,
  value: Date,
  options: Intl.DateTimeFormatOptions = {},
): string {
  return new Intl.DateTimeFormat(LOCALES[language], {
    ...options,
    numberingSystem: "latn",
  }).format(value);
}

/** Instant réel, exprimé dans le fuseau métier. */
export function formatDateTime(
  language: Language,
  value: Date | string,
  options: Intl.DateTimeFormatOptions = {},
): string {
  return new Intl.DateTimeFormat(LOCALES[language], {
    ...options,
    numberingSystem: "latn",
    timeZone: BUSINESS_TIME_ZONE,
  }).format(toDate(value));
}

/**
 * Montant en dinars, sans décimale par défaut.
 *
 * Le suffixe est manuel : `Intl` en style `currency` produirait
 * « 1 250 000,00 DZD » avec des marques bidi, alors que l'interface affiche
 * « 1 250 000 DA ». Callers : encapsuler dans `<bdi>` en RTL.
 */
export function formatCurrency(
  language: Language,
  value: number,
  options: { maximumFractionDigits?: number } = {},
): string {
  const unit = language === "ar" ? "د.ج" : "DA";
  const amount = formatNumber(language, value, {
    maximumFractionDigits: options.maximumFractionDigits ?? 0,
  });

  return `${amount} ${unit}`;
}

/** Pourcentage entier par défaut, symbole identique dans les deux langues. */
export function formatPercent(
  language: Language,
  value: number,
  options: { maximumFractionDigits?: number } = {},
): string {
  const amount = formatNumber(language, value, {
    maximumFractionDigits: options.maximumFractionDigits ?? 0,
  });

  return `${amount}%`;
}

/**
 * Clé `YYYY-MM-DD` → minuit **local**.
 *
 * Reproduit à l'identique l'helper dupliqué dans `manager/visits` et
 * `agent/calendar`, afin que les calculs de grille restent inchangés.
 */
export function parseDateKey(value: string): Date {
  return new Date(`${value}T00:00:00`);
}
