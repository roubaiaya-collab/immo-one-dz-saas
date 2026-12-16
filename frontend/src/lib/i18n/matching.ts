/**
 * Dictionnaire du domaine Matching (recommandations).
 *
 * Comme les autres dictionnaires de domaine, il ne contient que des libellés
 * d'interface. Les codes métier (statuts, motifs) viennent du Matching Service
 * et ne sont traduits qu'à l'affichage ; une valeur inconnue est montrée telle
 * quelle.
 */

import type { Language } from "./language";

export interface MatchingMessages {
  pageTitle: string;
  agentSubtitle: string;
  managerSubtitle: string;
  scopeNote: string;
  refresh: string;
  retry: string;
  loading: string;
  emptyTitle: string;
  emptyText: string;
  errorFallback: string;
  recommendationsFound: string;
  score: string;
  scoreUnavailable: string;
  scoreHelp: string;
  compatible: string;
  incompatible: string;
  statusTitle: string;
  updateStatus: string;
  reject: string;
  convert: string;
  converted: string;
  convertedNote: string;
  cancelExclusion: string;
  details: string;
  close: string;
  client: string;
  property: string;
  unknownClient: string;
  unknownProperty: string;
  lastCalculated: string;
  historyTitle: string;
  historyEmpty: string;
  rejectionTitle: string;
  rejectionReason: string;
  rejectionComment: string;
  confirm: string;
  cancel: string;
  processing: string;
  successStatus: string;
  successReject: string;
  successConvert: string;
  successCancel: string;
  exclusionHint: string;
  statuses: Record<string, string>;
  inactiveReasons: Record<string, string>;
  events: Record<string, string>;
}

const fr: MatchingMessages = {
  pageTitle: "Recommandations IA",
  agentSubtitle: "Des biens correspondant aux besoins de vos clients.",
  managerSubtitle:
    "Toutes les recommandations de votre agence, avec leur score et leur suivi commercial.",
  scopeNote: "Visibilité à l'échelle de l'agence.",
  refresh: "Actualiser",
  retry: "Réessayer",
  loading: "Chargement des recommandations...",
  emptyTitle: "Aucune suggestion disponible",
  emptyText: "Les nouvelles recommandations apparaîtront ici.",
  errorFallback: "Impossible de charger les recommandations.",
  recommendationsFound: "recommandations",
  score: "Score",
  scoreUnavailable: "Non calculé",
  scoreHelp:
    "Le score (0 à 100) et les critères obligatoires sont calculés par le moteur système.",
  compatible: "Compatible",
  incompatible: "Non compatible",
  statusTitle: "Statut commercial",
  updateStatus: "Mettre à jour",
  reject: "Rejeter le bien",
  convert: "Convertir",
  converted: "Converti",
  convertedNote: "Une recommandation convertie reste inactive.",
  cancelExclusion: "Annuler l'exclusion",
  details: "Détails",
  close: "Fermer",
  client: "Client",
  property: "Bien",
  unknownClient: "Client inconnu",
  unknownProperty: "Bien inconnu",
  lastCalculated: "Dernier calcul",
  historyTitle: "Historique",
  historyEmpty: "Aucun historique.",
  rejectionTitle: "Rejeter ce bien",
  rejectionReason: "Motif",
  rejectionComment: "Commentaire (facultatif)",
  confirm: "Confirmer",
  cancel: "Annuler",
  processing: "Traitement...",
  successStatus: "Statut commercial mis à jour.",
  successReject: "Bien exclu pour ce client.",
  successConvert: "Recommandation convertie.",
  successCancel: "Exclusion annulée.",
  exclusionHint:
    "L'annulation remet le statut commercial à « nouvelle » (sauf conversion) ; la recommandation reste inactive jusqu'au prochain calcul du service Matching.",
  statuses: {
    new: "Nouvelle",
    contacted: "Contactée",
    interested: "Intéressée",
    visit_scheduled: "Visite planifiée",
    negotiation: "Négociation",
  },
  inactiveReasons: {
    property_ineligible: "Bien non éligible",
    score_below_threshold: "Score sous le seuil",
    required_criteria_failed: "Critères obligatoires non satisfaits",
    client_inactive: "Client inactif",
    client_deleted: "Client supprimé",
    property_rejected: "Bien rejeté",
    converted: "Convertie",
    insufficient_data: "Données insuffisantes",
  },
  events: {
    created: "Création",
    recalculated: "Recalcul",
    commercial_status_changed: "Changement de statut commercial",
    property_rejected: "Bien rejeté",
    exclusion_cancelled: "Exclusion annulée",
    converted: "Conversion",
  },
};

const ar: MatchingMessages = {
  pageTitle: "توصيات الذكاء الاصطناعي",
  agentSubtitle: "عقارات تناسب احتياجات عملائك.",
  managerSubtitle: "كل توصيات وكالتك مع النتيجة والمتابعة التجارية.",
  scopeNote: "الرؤية على مستوى الوكالة.",
  refresh: "تحديث",
  retry: "إعادة المحاولة",
  loading: "جارٍ تحميل التوصيات...",
  emptyTitle: "لا توجد اقتراحات",
  emptyText: "ستظهر التوصيات الجديدة هنا.",
  errorFallback: "تعذر تحميل التوصيات.",
  recommendationsFound: "توصية",
  score: "النتيجة",
  scoreUnavailable: "غير محسوبة",
  scoreHelp: "تُحسب النتيجة (من 0 إلى 100) والمعايير الإلزامية بواسطة محرك النظام.",
  compatible: "متوافقة",
  incompatible: "غير متوافقة",
  statusTitle: "الحالة التجارية",
  updateStatus: "تحديث",
  reject: "استبعاد العقار",
  convert: "تحويل",
  converted: "محوّلة",
  convertedNote: "التوصية المحوّلة تبقى غير نشطة.",
  cancelExclusion: "إلغاء الاستبعاد",
  details: "التفاصيل",
  close: "إغلاق",
  client: "العميل",
  property: "العقار",
  unknownClient: "عميل غير معروف",
  unknownProperty: "عقار غير معروف",
  lastCalculated: "آخر حساب",
  historyTitle: "السجل",
  historyEmpty: "لا يوجد سجل.",
  rejectionTitle: "استبعاد هذا العقار",
  rejectionReason: "السبب",
  rejectionComment: "تعليق (اختياري)",
  confirm: "تأكيد",
  cancel: "إلغاء",
  processing: "جارٍ المعالجة...",
  successStatus: "تم تحديث الحالة التجارية.",
  successReject: "تم استبعاد العقار لهذا العميل.",
  successConvert: "تم تحويل التوصية.",
  successCancel: "تم إلغاء الاستبعاد.",
  exclusionHint:
    "تعيد الإلغاء الحالة التجارية إلى «جديدة» (ما لم تكن محوّلة)؛ وتبقى التوصية غير نشطة حتى الحساب التالي لخدمة المطابقة.",
  statuses: {
    new: "جديدة",
    contacted: "تم التواصل",
    interested: "مهتمة",
    visit_scheduled: "زيارة مجدولة",
    negotiation: "تفاوض",
  },
  inactiveReasons: {
    property_ineligible: "العقار غير مؤهل",
    score_below_threshold: "النتيجة أقل من العتبة",
    required_criteria_failed: "معايير إلزامية غير مستوفاة",
    client_inactive: "العميل غير نشط",
    client_deleted: "العميل محذوف",
    property_rejected: "تم استبعاد العقار",
    converted: "محوّلة",
    insufficient_data: "بيانات غير كافية",
  },
  events: {
    created: "إنشاء",
    recalculated: "إعادة حساب",
    commercial_status_changed: "تغيير الحالة التجارية",
    property_rejected: "استبعاد العقار",
    exclusion_cancelled: "إلغاء الاستبعاد",
    converted: "تحويل",
  },
};

export const matchingMessages: Record<Language, MatchingMessages> = {
  fr,
  ar,
};

export function getMatchingMessages(language: Language): MatchingMessages {
  return matchingMessages[language];
}
