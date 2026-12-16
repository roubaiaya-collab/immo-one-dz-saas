/**
 * Primitives de langue partagées par toute l'application.
 *
 * Ce module ne dépend d'aucun framework : il peut être utilisé côté serveur
 * (Server Components, route handlers) comme côté client. La page d'accueil
 * publique s'appuie déjà sur ces mêmes règles ; les batches suivants les
 * réutiliseront pour /login et les espaces privés.
 */

export type Language = "fr" | "ar";
export type Direction = "ltr" | "rtl";

/** Cookie historique de la page d'accueil, conservé pour la compatibilité. */
export const LANGUAGE_COOKIE = "immo_landing_language";

export const DEFAULT_LANGUAGE: Language = "fr";

export const LANGUAGES: readonly Language[] = ["fr", "ar"];

export function isLanguage(
  value: string | null | undefined,
): value is Language {
  return value === "fr" || value === "ar";
}

/** Toute valeur inconnue ou absente retombe sur le français. */
export function resolveLanguage(
  value: string | null | undefined,
): Language {
  return isLanguage(value) ? value : DEFAULT_LANGUAGE;
}

export function getDirection(language: Language): Direction {
  return language === "ar" ? "rtl" : "ltr";
}
