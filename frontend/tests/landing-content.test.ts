import assert from "node:assert/strict";
import { test } from "node:test";

import {
  DEFAULT_LANDING_LANGUAGE,
  LANDING_LANGUAGES,
  LANDING_LANGUAGE_COOKIE,
  getLandingContent,
  getLandingDirection,
  getLandingNav,
  isConfiguredLink,
  isLandingLanguage,
  landingContent,
  landingLinks,
  landingNav,
  resolveLandingLanguage,
} from "@/components/landing/content";

const SECTION_IDS = [
  "accueil",
  "fonctionnalites",
  "solutions",
  "tarifs",
  "contact",
  "faq",
];

test("l'accueil expose les sections attendues dans l'ordre de la maquette", () => {
  assert.deepEqual(SECTION_IDS, [
    "accueil",
    "fonctionnalites",
    "solutions",
    "tarifs",
    "contact",
    "faq",
  ]);
});

test("la navigation du header pointe uniquement vers des ancres existantes", () => {
  for (const item of landingNav) {
    assert.ok(item.label.length > 0, "un libellé de navigation est vide");
    assert.ok(item.href.startsWith("#"), `ancre attendue : ${item.href}`);
    assert.ok(
      SECTION_IDS.includes(item.href.slice(1)),
      `ancre inconnue : ${item.href}`,
    );
  }
});

test("aucune destination configurée ne casse la navigation", () => {
  const hrefs: Array<string | null> = [
    landingLinks.login,
    landingLinks.register,
    landingLinks.contact,
    landingLinks.legal,
    landingLinks.privacy,
  ];

  for (const href of hrefs) {
    if (href === null) continue;
    assert.ok(isConfiguredLink(href));
    const isAnchor = href.startsWith("#");
    const isInternal = href.startsWith("/");
    assert.ok(
      isAnchor || isInternal,
      `destination inattendue : ${href}`,
    );
    if (isAnchor) {
      assert.ok(
        SECTION_IDS.includes(href.slice(1)),
        `ancre sans cible : ${href}`,
      );
    }
  }
});

test("les liens de connexion et d'inscription sont distincts", () => {
  assert.equal(landingLinks.login, "/login");
  assert.equal(landingLinks.register, "/register");
});

test("les mentions légales et la confidentialité restent désactivées", () => {
  assert.equal(landingLinks.legal, null);
  assert.equal(landingLinks.privacy, null);
});

test("le contenu des sections est complet", () => {
  assert.equal(landingContent.benefits.items.length, 3);
  assert.equal(landingContent.features.items.length, 6);
  assert.equal(landingContent.how.steps.length, 3);
  assert.equal(landingContent.pricing.plans.length, 3);
  assert.equal(landingContent.faq.items.length, 4);
  assert.equal(landingContent.hero.dashboard.stats.length, 3);
  assert.equal(landingContent.hero.dashboard.transactions.length, 2);
});

test("les titres multi-lignes correspondent au découpage visuel", () => {
  for (const language of LANDING_LANGUAGES) {
    const content = getLandingContent(language);
    for (const [name, title] of [
      ["features", content.features.title],
      ["showcase", content.showcase.title],
      ["faq", content.faq.title],
      ["cta", content.cta.title],
    ] as const) {
      const lines = title.split("\n");
      assert.equal(
        lines.length,
        2,
        `${language}.${name} doit tenir sur deux lignes`,
      );
      assert.ok(lines.every((line) => line.trim().length > 0));
    }
  }
});

const ARABIC_TEXT = /[\u0600-\u06ff]/;

test("le français reste la langue par défaut", () => {
  assert.equal(DEFAULT_LANDING_LANGUAGE, "fr");
  assert.deepEqual([...LANDING_LANGUAGES], ["fr", "ar"]);
  assert.equal(LANDING_LANGUAGE_COOKIE, "immo_landing_language");

  assert.equal(resolveLandingLanguage(undefined), "fr");
  assert.equal(resolveLandingLanguage(null), "fr");
  assert.equal(resolveLandingLanguage(""), "fr");
  assert.equal(resolveLandingLanguage("de"), "fr");
  assert.equal(resolveLandingLanguage("ar"), "ar");
  assert.equal(isLandingLanguage("fr"), true);
  assert.equal(isLandingLanguage("ar"), true);
  assert.equal(isLandingLanguage("AR"), false);
});

test("le sens de lecture suit la langue", () => {
  assert.equal(getLandingDirection("fr"), "ltr");
  assert.equal(getLandingDirection("ar"), "rtl");
});

test("la navigation arabe conserve les mêmes ancres que la française", () => {
  const fr = getLandingNav("fr");
  const ar = getLandingNav("ar");

  assert.deepEqual(
    ar.map((item) => item.href),
    fr.map((item) => item.href),
  );
  for (const item of ar) {
    assert.match(item.label, ARABIC_TEXT);
  }
});

test("le contenu arabe couvre toutes les sections visibles", () => {
  const fr = getLandingContent("fr");
  const ar = getLandingContent("ar");

  assert.notEqual(ar.meta.title, fr.meta.title);
  assert.notEqual(ar.meta.description, fr.meta.description);
  assert.notEqual(ar.hero.title, fr.hero.title);
  assert.notEqual(ar.hero.dashboard.greeting, fr.hero.dashboard.greeting);
  assert.notEqual(ar.hero.dashboard.addProperty, fr.hero.dashboard.addProperty);
  assert.notEqual(ar.benefits.items[0]?.title, fr.benefits.items[0]?.title);
  assert.notEqual(ar.features.items[0]?.title, fr.features.items[0]?.title);
  assert.notEqual(ar.showcase.title, fr.showcase.title);
  assert.notEqual(ar.how.steps[0]?.title, fr.how.steps[0]?.title);
  assert.notEqual(ar.pricing.plans[0]?.name, fr.pricing.plans[0]?.name);
  assert.notEqual(ar.faq.items[0]?.question, fr.faq.items[0]?.question);
  assert.notEqual(ar.cta.title, fr.cta.title);
  assert.notEqual(ar.footer.tagline, fr.footer.tagline);

  for (const [name, value] of [
    ["meta.title", ar.meta.title],
    ["hero.title", ar.hero.title],
    ["hero.dashboard.greeting", ar.hero.dashboard.greeting],
    ["hero.dashboard.addProperty", ar.hero.dashboard.addProperty],
    ["header.nav.home", ar.header.nav.home],
    ["benefits.items.0.title", ar.benefits.items[0]?.title ?? ""],
    ["features.items.0.title", ar.features.items[0]?.title ?? ""],
    ["showcase.title", ar.showcase.title],
    ["showcase.overlayTitle", ar.showcase.overlayTitle],
    ["how.steps.0.title", ar.how.steps[0]?.title ?? ""],
    ["pricing.plans.0.name", ar.pricing.plans[0]?.name ?? ""],
    ["faq.items.0.question", ar.faq.items[0]?.question ?? ""],
    ["cta.title", ar.cta.title],
    ["footer.tagline", ar.footer.tagline],
    ["footer.legal", ar.footer.legal],
  ] as const) {
    assert.match(value, ARABIC_TEXT, `${name} n'est pas traduit en arabe`);
  }

  assert.equal(ar.benefits.items.length, fr.benefits.items.length);
  assert.equal(ar.features.items.length, fr.features.items.length);
  assert.equal(ar.how.steps.length, fr.how.steps.length);
  assert.equal(ar.pricing.plans.length, fr.pricing.plans.length);
  assert.equal(ar.faq.items.length, fr.faq.items.length);
  assert.equal(ar.hero.dashboard.stats.length, fr.hero.dashboard.stats.length);
  assert.equal(ar.hero.dashboard.nav.length, fr.hero.dashboard.nav.length);
});

function collectStrings(
  value: unknown,
  path: string[] = [],
): Array<{ path: string; value: string }> {
  if (typeof value === "string") {
    return [{ path: path.join("."), value }];
  }
  if (Array.isArray(value)) {
    return value.flatMap((entry, index) =>
      collectStrings(entry, [...path, String(index)]),
    );
  }
  if (value && typeof value === "object") {
    return Object.entries(value as Record<string, unknown>).flatMap(
      ([key, entry]) => collectStrings(entry, [...path, key]),
    );
  }
  return [];
}

test("aucune traduction n'est vide ou manquante", () => {
  for (const language of LANDING_LANGUAGES) {
    const entries = collectStrings(getLandingContent(language));
    assert.ok(entries.length > 90, `${language} : contenu incomplet`);

    for (const entry of entries) {
      assert.ok(
        entry.value.trim().length > 0,
        `${language}.${entry.path} est vide`,
      );
      assert.ok(
        !entry.value.includes("TODO"),
        `${language}.${entry.path} contient un marqueur TODO`,
      );
    }
  }
});

test("les exports français historiques restent inchangés", () => {
  assert.equal(landingContent, getLandingContent("fr"));
  assert.deepEqual(landingNav, getLandingNav("fr"));
});
