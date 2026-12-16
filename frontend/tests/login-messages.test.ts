import assert from "node:assert/strict";
import { test } from "node:test";

import {
  AUTH_ERROR_TRANSLATIONS_AR,
  localizeLoginError,
} from "@/app/login/auth-errors";
import {
  getLoginMessages,
  loginMessages,
} from "@/app/login/messages";

const ARABIC_TEXT = /[\u0600-\u06FF]/;

function collectLeafPaths(
  value: Record<string, unknown>,
  prefix = "",
): string[] {
  return Object.entries(value).flatMap(([key, entry]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    if (entry && typeof entry === "object" && !Array.isArray(entry)) {
      return collectLeafPaths(entry as Record<string, unknown>, path);
    }
    return [path];
  });
}

function collectStrings(value: unknown, path = ""): Array<{
  path: string;
  value: string;
}> {
  if (typeof value === "string") {
    return [{ path, value }];
  }
  if (value && typeof value === "object") {
    return Object.entries(value as Record<string, unknown>).flatMap(
      ([key, entry]) =>
        collectStrings(entry, path ? `${path}.${key}` : key),
    );
  }
  return [];
}

test("le dictionnaire de connexion expose les mêmes clés en FR et AR", () => {
  const frKeys = collectLeafPaths(
    loginMessages.fr as unknown as Record<string, unknown>,
  ).sort();
  const arKeys = collectLeafPaths(
    loginMessages.ar as unknown as Record<string, unknown>,
  ).sort();

  assert.ok(frKeys.length > 0, "le dictionnaire de connexion est vide");
  assert.deepEqual(arKeys, frKeys);
});

test("aucune traduction de connexion n'est vide", () => {
  for (const language of ["fr", "ar"] as const) {
    for (const entry of collectStrings(getLoginMessages(language))) {
      assert.ok(
        entry.value.trim().length > 0,
        `${language}.${entry.path} est vide`,
      );
    }
  }
});

test("les valeurs arabes de connexion sont réellement traduites", () => {
  for (const entry of collectStrings(loginMessages.ar)) {
    // L'adresse d'exemple reste volontairement en LTR dans les deux langues.
    if (entry.path === "emailPlaceholder") continue;
    assert.match(
      entry.value,
      ARABIC_TEXT,
      `ar.${entry.path} ne contient pas de texte arabe`,
    );
  }

  assert.equal(loginMessages.ar.emailPlaceholder, "vous@agence.dz");
});

test("getLoginMessages renvoie le dictionnaire de la langue demandée", () => {
  assert.equal(getLoginMessages("fr"), loginMessages.fr);
  assert.equal(getLoginMessages("ar"), loginMessages.ar);
});

test("toutes les erreurs serveur connues sont traduites en arabe", () => {
  const entries = Object.entries(AUTH_ERROR_TRANSLATIONS_AR);
  assert.ok(entries.length > 0, "aucune erreur serveur n'est traduite");

  for (const [french, arabic] of entries) {
    assert.equal(localizeLoginError(french, "ar"), arabic);
    assert.match(arabic, ARABIC_TEXT, `${french} n'est pas traduit en arabe`);
    assert.notEqual(arabic, french);
  }
});

test("un message serveur inconnu reste inchangé", () => {
  const unknown = "Erreur serveur inattendue.";
  assert.equal(localizeLoginError(unknown, "ar"), unknown);
});

test("les messages restent inchangés en français", () => {
  for (const french of Object.keys(AUTH_ERROR_TRANSLATIONS_AR)) {
    assert.equal(localizeLoginError(french, "fr"), french);
  }
});
