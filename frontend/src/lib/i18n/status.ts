/**
 * Traduction d'affichage des vocabulaires métier.
 *
 * Invariant absolu : les **valeurs** restent celles du contrat BFF. Plusieurs
 * vocabulaires utilisent d'ailleurs des chaînes françaises comme identifiants
 * (`"En attente"`, `"RDV"`, `"Confirmée"`…) : elles ne sont jamais normalisées
 * ni traduites, seuls les libellés affichés changent.
 *
 * Ce module est volontairement autonome : il n'importe pas `manager-adapters`
 * (qui dépend des types de pages). La parité entre les deux est verrouillée par
 * `tests/app-i18n.test.ts`.
 */

import type { Language } from "./language";

export type StatusDomain =
  | "propertyType"
  | "transaction"
  | "propertyStatus"
  | "clientType"
  | "clientStatus"
  | "followUp"
  | "visitType"
  | "visitStatus";

export type StatusLabel = Record<Language, string>;

/**
 * Valeurs stables, dans l'ordre exact des constantes de `manager-adapters.ts`.
 * Une valeur inconnue traverse `labelForStatus` sans être modifiée.
 */
export const STATUS_VALUES: Record<StatusDomain, readonly string[]> = {
  propertyType: ["apartment", "villa", "house", "land", "commercial", "office"],
  transaction: ["sale", "rent"],
  propertyStatus: [
    "available",
    "reserved",
    "negotiating",
    "sold",
    "rented",
    "archived",
  ],
  clientType: ["acheteur", "locataire", "propriétaire"],
  clientStatus: ["En attente", "En négociation", "Satisfait"],
  followUp: ["Nouveau", "En cours", "À relancer", "Converti"],
  visitType: ["Visite", "RDV", "Relance", "Réunion"],
  visitStatus: ["À confirmer", "Confirmée", "Terminée", "Annulée"],
};

export const STATUS_LABELS: Record<
  StatusDomain,
  Record<string, StatusLabel>
> = {
  propertyType: {
    apartment: { fr: "Appartement", ar: "شقة" },
    villa: { fr: "Villa", ar: "فيلا" },
    house: { fr: "Maison", ar: "منزل" },
    land: { fr: "Terrain", ar: "أرض" },
    commercial: { fr: "Local commercial", ar: "محل تجاري" },
    office: { fr: "Bureau", ar: "مكتب" },
  },
  transaction: {
    sale: { fr: "Vente", ar: "بيع" },
    rent: { fr: "Location", ar: "إيجار" },
  },
  propertyStatus: {
    available: { fr: "Disponible", ar: "متاح" },
    reserved: { fr: "Réservé", ar: "محجوز" },
    negotiating: { fr: "En négociation", ar: "قيد التفاوض" },
    sold: { fr: "Vendu", ar: "مُباع" },
    rented: { fr: "Loué", ar: "مُكترى" },
    archived: { fr: "Archivé", ar: "مؤرشف" },
  },
  clientType: {
    acheteur: { fr: "Acheteur", ar: "مشترٍ" },
    locataire: { fr: "Locataire", ar: "مستأجر" },
    propriétaire: { fr: "Propriétaire", ar: "مالك" },
  },
  clientStatus: {
    "En attente": { fr: "En attente", ar: "قيد الانتظار" },
    "En négociation": { fr: "En négociation", ar: "قيد التفاوض" },
    Satisfait: { fr: "Satisfait", ar: "راضٍ" },
  },
  followUp: {
    Nouveau: { fr: "Nouveau", ar: "جديد" },
    "En cours": { fr: "En cours", ar: "قيد المعالجة" },
    "À relancer": { fr: "À relancer", ar: "بحاجة إلى متابعة" },
    Converti: { fr: "Converti", ar: "مُحوَّل" },
  },
  visitType: {
    Visite: { fr: "Visite", ar: "زيارة" },
    RDV: { fr: "RDV", ar: "موعد" },
    Relance: { fr: "Relance", ar: "متابعة" },
    Réunion: { fr: "Réunion", ar: "اجتماع" },
  },
  visitStatus: {
    "À confirmer": { fr: "À confirmer", ar: "بحاجة إلى تأكيد" },
    Confirmée: { fr: "Confirmée", ar: "مؤكدة" },
    Terminée: { fr: "Terminée", ar: "منتهية" },
    Annulée: { fr: "Annulée", ar: "ملغاة" },
  },
};

/**
 * Libellé d'affichage d'une valeur métier.
 *
 * La valeur d'entrée n'est jamais trimée, recasée ni désaccentuée : une valeur
 * inconnue est retournée telle quelle pour rester lisible sans casser le contrat.
 */
export function labelForStatus(
  domain: StatusDomain,
  value: string,
  language: Language,
): string {
  return STATUS_LABELS[domain][value]?.[language] ?? value;
}

/**
 * Liste ordonnée d'options prêtes à afficher.
 *
 * Utilisable aussi bien pour les vocabulaires à code (`apartment`,
 * `available`…) que pour ceux dont la valeur est déjà le libellé français.
 */
export function statusOptions(
  domain: StatusDomain,
  language: Language,
): ReadonlyArray<{ value: string; label: string }> {
  return STATUS_VALUES[domain].map((value) => ({
    value,
    label: labelForStatus(domain, value, language),
  }));
}
