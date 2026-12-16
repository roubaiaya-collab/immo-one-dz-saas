/**
 * Lecture serveur de la langue.
 *
 * Unique porte d'entrée pour les layouts de rôle : ils sont déjà dynamiques
 * (`requireRole` → `cookies()`), donc cette lecture n'ajoute aucune dynamique.
 *
 * `language.ts` reste framework-agnostique ; seul ce module connaît
 * `next/headers`, et il n'est jamais importé par les tests Node.
 */

import { cookies } from "next/headers";

import { LANGUAGE_COOKIE, resolveLanguage, type Language } from "./language";

export async function readLanguage(): Promise<Language> {
  const store = await cookies();

  return resolveLanguage(store.get(LANGUAGE_COOKIE)?.value);
}
