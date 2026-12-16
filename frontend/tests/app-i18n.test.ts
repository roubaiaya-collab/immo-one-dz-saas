import assert from "node:assert/strict";
import { test } from "node:test";

import type { ClientStatus, ClientType, FollowUpStatus } from "@/app/manager/clients/types";
import type { VisitStatus, VisitType } from "@/app/manager/visits/types";
import type { UserRole } from "@/lib/auth/roles";
import { ROLE_LABEL } from "@/lib/auth/roles";
import {
  ADMIN_NAV_KEYS,
  AGENT_NAV_KEYS,
  LANGUAGE_NAMES,
  LANGUAGE_SHORT,
  MANAGER_NAV_KEYS,
  appShellMessages,
  getAppShellMessages,
} from "@/lib/i18n/app-shell";
import {
  LANGUAGE_COOKIE_MAX_AGE_SECONDS,
  serializeLanguageCookie,
  writeLanguageCookie,
} from "@/lib/i18n/cookie";
import {
  BUSINESS_TIME_ZONE,
  LOCALES,
  formatCurrency,
  formatDateKey,
  formatDateTime,
  formatLocalDate,
  formatNumber,
  formatPercent,
  parseDateKey,
} from "@/lib/i18n/format";
import { LANGUAGES, LANGUAGE_COOKIE, resolveLanguage } from "@/lib/i18n/language";
import {
  STATUS_LABELS,
  STATUS_VALUES,
  labelForStatus,
  statusOptions,
  type StatusDomain,
} from "@/lib/i18n/status";
import {
  CLIENT_STATUS_OPTIONS,
  CLIENT_TYPE_OPTIONS,
  FOLLOW_UP_OPTIONS,
  PROPERTY_STATUS_OPTIONS,
  PROPERTY_TYPE_OPTIONS,
  TRANSACTION_OPTIONS,
  VISIT_STATUS_OPTIONS,
  VISIT_TYPE_OPTIONS,
} from "@/lib/api/manager-adapters";

const ARABIC_TEXT = /[\u0600-\u06FF]/;
const ARABIC_DIGITS = /[\u0660-\u0669\u06f0-\u06f9]/;
const BIDI_MARKS = /[\u200e\u200f\u202a-\u202e]/g;

/** Neutralise les marques bidi et les espaces insécables produits par ICU. */
function normalize(value: string): string {
  return value
    .replace(BIDI_MARKS, "")
    .replace(/[\u00a0\u202f]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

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
      ([key, entry]) => collectStrings(entry, path ? `${path}.${key}` : key),
    );
  }
  return [];
}

/**
 * Couvertures vérifiées à la compilation : ajouter un membre d'union sans
 * libellé casse `tsc --noEmit`, pas seulement l'exécution des tests.
 */
const ROLE_COVERAGE: Record<UserRole, true> = {
  super_admin: true,
  admin: true,
  manager: true,
  agent: true,
};

const CLIENT_STATUS_COVERAGE: Record<ClientStatus, true> = {
  "En attente": true,
  "En négociation": true,
  Satisfait: true,
};

const CLIENT_TYPE_COVERAGE: Record<ClientType, true> = {
  acheteur: true,
  locataire: true,
  propriétaire: true,
};

const FOLLOW_UP_COVERAGE: Record<FollowUpStatus, true> = {
  Nouveau: true,
  "En cours": true,
  "À relancer": true,
  Converti: true,
};

const VISIT_TYPE_COVERAGE: Record<VisitType, true> = {
  Visite: true,
  RDV: true,
  Relance: true,
  Réunion: true,
};

const VISIT_STATUS_COVERAGE: Record<VisitStatus, true> = {
  "À confirmer": true,
  Confirmée: true,
  Terminée: true,
  Annulée: true,
};

function assertSameSet(actual: readonly string[], expected: readonly string[]) {
  assert.deepEqual([...actual].sort(), [...expected].sort());
}

function assertOptionLabels(
  domain: StatusDomain,
  options: readonly { value: string; label: string }[],
) {
  for (const option of options) {
    assert.equal(
      labelForStatus(domain, option.value, "fr"),
      option.label,
      `${domain}.${option.value}`,
    );
  }
}

/* -------------------------------------------------------------------------- */
/* Coquille authentifiée                                                      */
/* -------------------------------------------------------------------------- */

test("la coquille expose les mêmes clés dans les deux langues", () => {
  const frKeys = collectLeafPaths(
    appShellMessages.fr as unknown as Record<string, unknown>,
  ).sort();
  const arKeys = collectLeafPaths(
    appShellMessages.ar as unknown as Record<string, unknown>,
  ).sort();

  assert.ok(frKeys.length > 0, "le dictionnaire de coquille est vide");
  assert.deepEqual(arKeys, frKeys);
});

test("aucun libellé de coquille n'est vide", () => {
  for (const language of LANGUAGES) {
    const entries = collectStrings(getAppShellMessages(language));

    assert.ok(entries.length > 0, `${language} : dictionnaire vide`);
    for (const entry of entries) {
      assert.ok(
        entry.value.trim().length > 0,
        `${language}.${entry.path} est vide`,
      );
    }
  }
});

test("les libellés arabes de la coquille sont réellement traduits", () => {
  for (const entry of collectStrings(appShellMessages.ar)) {
    assert.match(
      entry.value,
      ARABIC_TEXT,
      `ar.${entry.path} ne contient pas de texte arabe`,
    );
  }
});

test("les libellés de rôle sont une copie de présentation de ROLE_LABEL", () => {
  assertSameSet(
    Object.keys(appShellMessages.fr.roles),
    Object.keys(ROLE_COVERAGE),
  );
  assert.deepEqual(appShellMessages.fr.roles, ROLE_LABEL);
});

test("la navigation de chaque rôle couvre exactement ses clés", () => {
  assertSameSet(
    Object.keys(appShellMessages.fr.navigation.admin.items),
    ADMIN_NAV_KEYS,
  );
  assertSameSet(
    Object.keys(appShellMessages.fr.navigation.manager.items),
    MANAGER_NAV_KEYS,
  );
  assertSameSet(
    Object.keys(appShellMessages.fr.navigation.agent.items),
    AGENT_NAV_KEYS,
  );

  assertSameSet(
    Object.keys(appShellMessages.ar.navigation.admin.items),
    ADMIN_NAV_KEYS,
  );
  assertSameSet(
    Object.keys(appShellMessages.ar.navigation.manager.items),
    MANAGER_NAV_KEYS,
  );
  assertSameSet(
    Object.keys(appShellMessages.ar.navigation.agent.items),
    AGENT_NAV_KEYS,
  );
});

test("les autonymes et codes courts couvrent toutes les langues", () => {
  assertSameSet(Object.keys(LANGUAGE_NAMES), LANGUAGES);
  assertSameSet(Object.keys(LANGUAGE_SHORT), LANGUAGES);
  assert.ok(ARABIC_TEXT.test(LANGUAGE_NAMES.ar));
  assert.equal(LANGUAGE_SHORT.fr, "FR");
  assert.equal(LANGUAGE_SHORT.ar, "AR");
});

test("getAppShellMessages renvoie le dictionnaire de la langue demandée", () => {
  assert.equal(getAppShellMessages("fr"), appShellMessages.fr);
  assert.equal(getAppShellMessages("ar"), appShellMessages.ar);
});

/* -------------------------------------------------------------------------- */
/* Statuts : valeurs de contrat inchangées                                    */
/* -------------------------------------------------------------------------- */

test("chaque libellé de statut expose exactement fr et ar", () => {
  for (const domain of Object.keys(STATUS_LABELS) as StatusDomain[]) {
    for (const [value, labels] of Object.entries(STATUS_LABELS[domain])) {
      assert.deepEqual(
        Object.keys(labels).sort(),
        ["ar", "fr"],
        `${domain}.${value}`,
      );
    }
  }
});

test("chaque valeur canonique possède un libellé français et arabe", () => {
  for (const domain of Object.keys(STATUS_VALUES) as StatusDomain[]) {
    assert.ok(STATUS_VALUES[domain].length > 0, `${domain} : aucune valeur`);

    for (const value of STATUS_VALUES[domain]) {
      const labels = STATUS_LABELS[domain][value];

      assert.ok(labels, `${domain}.${value} : libellé absent`);
      assert.ok(labels.fr.trim().length > 0, `${domain}.${value}.fr vide`);
      assert.ok(labels.ar.trim().length > 0, `${domain}.${value}.ar vide`);
    }
  }
});

test("aucune valeur ni aucun libellé de statut n'est orphelin", () => {
  for (const domain of Object.keys(STATUS_VALUES) as StatusDomain[]) {
    assertSameSet(
      Object.keys(STATUS_LABELS[domain]),
      STATUS_VALUES[domain],
    );
  }
});

test("les libellés arabes de statut utilisent l'écriture arabe", () => {
  for (const domain of Object.keys(STATUS_LABELS) as StatusDomain[]) {
    for (const [value, labels] of Object.entries(STATUS_LABELS[domain])) {
      assert.match(labels.ar, ARABIC_TEXT, `${domain}.${value}.ar`);
    }
  }
});

test("les unions de types couvrent exactement STATUS_VALUES", () => {
  assertSameSet(STATUS_VALUES.clientStatus, Object.keys(CLIENT_STATUS_COVERAGE));
  assertSameSet(STATUS_VALUES.clientType, Object.keys(CLIENT_TYPE_COVERAGE));
  assertSameSet(STATUS_VALUES.followUp, Object.keys(FOLLOW_UP_COVERAGE));
  assertSameSet(STATUS_VALUES.visitType, Object.keys(VISIT_TYPE_COVERAGE));
  assertSameSet(STATUS_VALUES.visitStatus, Object.keys(VISIT_STATUS_COVERAGE));
});

test("STATUS_VALUES reprend les valeurs des adaptateurs, dans le même ordre", () => {
  assert.deepEqual(
    STATUS_VALUES.propertyType,
    PROPERTY_TYPE_OPTIONS.map((option) => option.value),
  );
  assert.deepEqual(
    STATUS_VALUES.transaction,
    TRANSACTION_OPTIONS.map((option) => option.value),
  );
  assert.deepEqual(
    STATUS_VALUES.propertyStatus,
    PROPERTY_STATUS_OPTIONS.map((option) => option.value),
  );
  assert.deepEqual(
    STATUS_VALUES.clientType,
    CLIENT_TYPE_OPTIONS.map((option) => option.value),
  );
  assert.deepEqual(
    STATUS_VALUES.clientStatus,
    CLIENT_STATUS_OPTIONS.map((option) => option.value),
  );
  assert.deepEqual(
    STATUS_VALUES.followUp,
    FOLLOW_UP_OPTIONS.map((option) => option.value),
  );

  // Ces deux constantes sont des tableaux de chaînes, pas des { value, label }.
  assert.deepEqual(STATUS_VALUES.visitType, [...VISIT_TYPE_OPTIONS]);
  assert.deepEqual(STATUS_VALUES.visitStatus, [...VISIT_STATUS_OPTIONS]);
});

test("les libellés français restent identiques aux adaptateurs actuels", () => {
  assertOptionLabels("propertyType", PROPERTY_TYPE_OPTIONS);
  assertOptionLabels("transaction", TRANSACTION_OPTIONS);
  assertOptionLabels("propertyStatus", PROPERTY_STATUS_OPTIONS);
  assertOptionLabels("clientType", CLIENT_TYPE_OPTIONS);
  assertOptionLabels("clientStatus", CLIENT_STATUS_OPTIONS);
  assertOptionLabels("followUp", FOLLOW_UP_OPTIONS);

  for (const value of VISIT_TYPE_OPTIONS) {
    assert.equal(labelForStatus("visitType", value, "fr"), value);
  }
  for (const value of VISIT_STATUS_OPTIONS) {
    assert.equal(labelForStatus("visitStatus", value, "fr"), value);
  }
});

test("labelForStatus ne normalise jamais la valeur et retombe sur l'entrée", () => {
  assert.equal(labelForStatus("propertyStatus", "inconnu", "fr"), "inconnu");
  assert.equal(labelForStatus("clientStatus", " en attente ", "ar"), " en attente ");
  assert.equal(labelForStatus("visitType", "RDV", "ar"), "موعد");
});

test("statusOptions conserve l'ordre canonique et gère les deux formes", () => {
  const statuses = statusOptions("visitStatus", "fr");

  assert.deepEqual(
    statuses.map((option) => option.value),
    [...VISIT_STATUS_OPTIONS],
  );
  assert.deepEqual(statuses[0], {
    value: "À confirmer",
    label: "À confirmer",
  });
  assert.deepEqual(statusOptions("visitStatus", "ar")[0], {
    value: "À confirmer",
    label: "بحاجة إلى تأكيد",
  });
});

/* -------------------------------------------------------------------------- */
/* Cookie                                                                     */
/* -------------------------------------------------------------------------- */

test("le cookie de langue reproduit exactement celui du landing", () => {
  assert.equal(LANGUAGE_COOKIE, "immo_landing_language");
  assert.equal(LANGUAGE_COOKIE_MAX_AGE_SECONDS, 60 * 60 * 24 * 365);
  assert.equal(
    serializeLanguageCookie("ar"),
    "immo_landing_language=ar; path=/; max-age=31536000; samesite=lax",
  );
  assert.equal(
    serializeLanguageCookie("fr", { secure: false }),
    "immo_landing_language=fr; path=/; max-age=31536000; samesite=lax",
  );
});

test("l'option secure n'est ajoutée que si elle est demandée", () => {
  assert.equal(
    serializeLanguageCookie("fr", { secure: true }),
    "immo_landing_language=fr; path=/; max-age=31536000; samesite=lax; secure",
  );
});

test("hors navigateur, l'écriture du cookie est un no-op signalé", () => {
  assert.equal(typeof document, "undefined");
  assert.equal(writeLanguageCookie("ar"), false);
});

/* -------------------------------------------------------------------------- */
/* Formatage                                                                  */
/* -------------------------------------------------------------------------- */

test("les nombres utilisent des chiffres latins dans les deux langues", () => {
  for (const language of LANGUAGES) {
    const value = formatNumber(language, 1250000);

    assert.doesNotMatch(value, ARABIC_DIGITS);
    assert.equal(
      value.replace(/\D/g, ""),
      "1250000",
      `${language} : ${JSON.stringify(value)}`,
    );
  }

  assert.equal(normalize(formatNumber("fr", 1250000)), "1 250 000");
  assert.equal(normalize(formatNumber("ar", 1250000)), "1.250.000");
});

test("le montant reprend le format existant, sans décimale", () => {
  const fr = normalize(formatCurrency("fr", 1250000));
  const ar = normalize(formatCurrency("ar", 1250000));

  assert.equal(fr, "1 250 000 DA");
  assert.equal(ar, "1.250.000 د.ج");
  assert.doesNotMatch(fr, /,\d/);
  assert.doesNotMatch(ar, /,\d/);
  assert.match(ar, ARABIC_TEXT);
  assert.doesNotMatch(ar, ARABIC_DIGITS);
});

test("le pourcentage est entier par défaut", () => {
  assert.equal(formatPercent("fr", 12), "12%");
  assert.equal(formatPercent("ar", 12), "12%");
  assert.equal(formatPercent("fr", 12.34), "12%");
});

test("formatDateKey affiche le jour de la clé, sans décalage", () => {
  assert.equal(
    normalize(
      formatDateKey("fr", "2026-01-05", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      }),
    ),
    "05/01/2026",
  );

  const cases: ReadonlyArray<readonly [string, string]> = [
    ["2026-01-01", "01"],
    ["2024-02-29", "29"],
    ["2025-03-31", "31"],
    ["2026-06-15", "15"],
    ["2026-12-31", "31"],
  ];

  for (const [key, day] of cases) {
    assert.equal(
      normalize(formatDateKey("fr", key, { day: "2-digit" })),
      day,
      `fr ${key}`,
    );
    assert.equal(
      normalize(formatDateKey("ar", key, { day: "2-digit" })).replace(
        /\D/g,
        "",
      ),
      day,
      `ar ${key}`,
    );
  }
});

test("formatDateKey arabe utilise les mois algériens et des chiffres latins", () => {
  const value = normalize(
    formatDateKey("ar", "2026-01-05", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    }),
  );

  assert.match(value, ARABIC_TEXT);
  assert.match(value, /2026/);
  assert.doesNotMatch(value, ARABIC_DIGITS);
});

test("une clé invalide est retournée telle quelle", () => {
  assert.equal(formatDateKey("fr", "2026-1-5"), "2026-1-5");
  assert.equal(formatDateKey("fr", ""), "");
});

test("parseDateKey conserve la sémantique locale existante", () => {
  const parsed = parseDateKey("2026-01-05");

  assert.equal(parsed.getFullYear(), 2026);
  assert.equal(parsed.getMonth(), 0);
  assert.equal(parsed.getDate(), 5);
  assert.equal(parsed.getHours(), 0);
  assert.equal(parsed.getMinutes(), 0);
});

test("formatLocalDate lit les composants locaux d'une date de grille", () => {
  const gridDate = parseDateKey("2026-01-05");

  assert.equal(
    normalize(
      formatLocalDate("fr", gridDate, {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      }),
    ),
    "05/01/2026",
  );
});

test("formatDateTime exprime un instant dans le fuseau métier", () => {
  assert.equal(BUSINESS_TIME_ZONE, "Africa/Algiers");
  assert.equal(
    normalize(
      formatDateTime("fr", "2026-01-05T23:30:00Z", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      }),
    ),
    "06/01/2026",
  );
});

test("les locales de formatage sont explicites", () => {
  assert.deepEqual(LOCALES, { fr: "fr-DZ", ar: "ar-DZ" });
});

/* -------------------------------------------------------------------------- */
/* Repli de langue                                                            */
/* -------------------------------------------------------------------------- */

test("une langue inconnue retombe sur le français", () => {
  assert.equal(resolveLanguage("en"), "fr");
  assert.equal(resolveLanguage(undefined), "fr");
});
