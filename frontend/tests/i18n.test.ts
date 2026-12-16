import assert from "node:assert/strict";
import { test } from "node:test";

import {
  DEFAULT_LANDING_LANGUAGE,
  LANDING_LANGUAGES,
  LANDING_LANGUAGE_COOKIE,
  getLandingDirection,
  resolveLandingLanguage,
} from "@/components/landing/content";
import {
  DEFAULT_LANGUAGE,
  LANGUAGES,
  LANGUAGE_COOKIE,
  getDirection,
  isLanguage,
  resolveLanguage,
} from "@/lib/i18n/language";
import { commonMessages, getMessages } from "@/lib/i18n/messages";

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

test("le français est la langue par défaut", () => {
  assert.equal(DEFAULT_LANGUAGE, "fr");
  assert.equal(LANGUAGE_COOKIE, "immo_landing_language");
  assert.deepEqual(LANGUAGES, ["fr", "ar"]);
});

test("resolveLanguage normalise les valeurs connues", () => {
  assert.equal(resolveLanguage("fr"), "fr");
  assert.equal(resolveLanguage("ar"), "ar");
});

test("les valeurs inconnues ou absentes retombent sur le français", () => {
  for (const value of [null, undefined, "", "FR", "AR", "en", "arabe"]) {
    assert.equal(resolveLanguage(value), "fr", `valeur : ${String(value)}`);
  }
});

test("isLanguage ne reconnaît que fr et ar", () => {
  assert.equal(isLanguage("fr"), true);
  assert.equal(isLanguage("ar"), true);
  assert.equal(isLanguage("en"), false);
  assert.equal(isLanguage(null), false);
});

test("getDirection renvoie le sens de lecture attendu", () => {
  assert.equal(getDirection("fr"), "ltr");
  assert.equal(getDirection("ar"), "rtl");
});

test("le dictionnaire commun expose les mêmes clés dans les deux langues", () => {
  const frKeys = collectLeafPaths(
    commonMessages.fr as unknown as Record<string, unknown>,
  ).sort();
  const arKeys = collectLeafPaths(
    commonMessages.ar as unknown as Record<string, unknown>,
  ).sort();

  assert.ok(frKeys.length > 0, "le dictionnaire commun est vide");
  assert.deepEqual(arKeys, frKeys);
});

test("aucune traduction commune n'est vide", () => {
  for (const language of LANGUAGES) {
    const entries = collectStrings(getMessages(language));
    assert.ok(entries.length > 0, `${language} : dictionnaire vide`);

    for (const entry of entries) {
      assert.ok(
        entry.value.trim().length > 0,
        `${language}.${entry.path} est vide`,
      );
    }
  }
});

test("les valeurs arabes sont réellement traduites", () => {
  for (const entry of collectStrings(commonMessages.ar)) {
    assert.match(
      entry.value,
      ARABIC_TEXT,
      `ar.${entry.path} ne contient pas de texte arabe`,
    );
  }
});

test("getMessages renvoie le dictionnaire de la langue demandée", () => {
  assert.equal(getMessages("fr"), commonMessages.fr);
  assert.equal(getMessages("ar"), commonMessages.ar);
});

test("les exports de la page d'accueil restent compatibles", () => {
  assert.equal(DEFAULT_LANDING_LANGUAGE, DEFAULT_LANGUAGE);
  assert.equal(LANDING_LANGUAGE_COOKIE, LANGUAGE_COOKIE);
  assert.deepEqual(LANDING_LANGUAGES, LANGUAGES);
  assert.equal(resolveLandingLanguage, resolveLanguage);
  assert.equal(getLandingDirection, getDirection);
});
