/**
 * Cookie de langue des espaces authentifiés.
 *
 * Il s'agit du **même cookie que la page d'accueil** (`immo_landing_language`),
 * avec les mêmes options : `path=/`, un an, `samesite=lax`, `secure` seulement
 * en HTTPS. Le landing n'est pas modifié ; ce module se contente de reproduire
 * sa sérialisation à l'octet près.
 *
 * Écriture uniquement sur action explicite de l'utilisateur (sélecteur) :
 * jamais au montage, jamais dans un effet de synchronisation, jamais au rendu.
 */

import { LANGUAGE_COOKIE, resolveLanguage, type Language } from "./language";

export const LANGUAGE_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

/** Sérialisation pure, testable hors navigateur. */
export function serializeLanguageCookie(
  language: Language,
  options: { secure?: boolean } = {},
): string {
  const secure = options.secure ? "; secure" : "";

  return `${LANGUAGE_COOKIE}=${language}; path=/; max-age=${LANGUAGE_COOKIE_MAX_AGE_SECONDS}; samesite=lax${secure}`;
}

/**
 * Écrit le cookie et confirme l'écriture.
 *
 * La relecture n'a lieu qu'ici, donc après une interaction utilisateur : aucun
 * code de rendu ne lit `document.cookie`. Un navigateur qui refuse le cookie
 * (contexte bloqué, stockage désactivé) ne lève pas d'erreur, d'où la
 * vérification — l'appelant peut ainsi annuler son changement d'état.
 *
 * @returns `true` si le cookie est effectivement présent après écriture.
 */
export function writeLanguageCookie(language: Language): boolean {
  if (typeof document === "undefined") return false;

  const resolved = resolveLanguage(language);
  const secure =
    typeof window !== "undefined" && window.location.protocol === "https:";

  document.cookie = serializeLanguageCookie(resolved, { secure });

  return document.cookie
    .split(";")
    .map((entry) => entry.trim())
    .includes(`${LANGUAGE_COOKIE}=${resolved}`);
}
