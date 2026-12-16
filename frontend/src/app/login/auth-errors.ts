/**
 * Traduction d'affichage des erreurs d'authentification connues.
 *
 * Les messages proviennent de `lib/auth/identity.ts` et de la route BFF
 * `/api/auth/login`. Le backend n'est pas modifié : on effectue uniquement une
 * correspondance exacte côté présentation, avec repli sur le message d'origine
 * lorsqu'il est inconnu.
 */

import type { Language } from "@/lib/i18n/language";

export const AUTH_ERROR_TRANSLATIONS_AR: Readonly<Record<string, string>> = {
  "Le service d'authentification est injoignable. Vérifiez qu'il est démarré.":
    "خدمة المصادقة غير متاحة. تحقّق من تشغيلها.",
  "L'agence de ce compte n'est pas active. Contactez l'administrateur.":
    "حساب هذه الوكالة غير مُفعّل. يرجى التواصل مع المسؤول.",
  "Adresse e-mail ou mot de passe incorrect.":
    "البريد الإلكتروني أو كلمة المرور غير صحيحة.",
  "Identifiants invalides. Vérifiez votre adresse e-mail et votre mot de passe.":
    "بيانات الدخول غير صالحة. تحقّق من بريدك الإلكتروني وكلمة المرور.",
  "Trop de tentatives. Réessayez dans quelques instants.":
    "محاولات كثيرة جدًا. يرجى المحاولة بعد قليل.",
  "La connexion a échoué. Réessayez.":
    "فشل تسجيل الدخول. يرجى المحاولة مرة أخرى.",
  "Réponse inattendue du service d'authentification.":
    "استجابة غير متوقعة من خدمة المصادقة.",
  "Impossible de lire le profil de l'utilisateur connecté.":
    "تعذّر قراءة ملف المستخدم المتصل.",
  "L'annuaire des employés est indisponible.": "دليل الموظفين غير متاح.",
  "Votre session a expiré. Veuillez vous reconnecter.":
    "انتهت جلستك. يرجى تسجيل الدخول مرة أخرى.",
  "Le service d'authentification est temporairement indisponible.":
    "خدمة المصادقة غير متاحة مؤقتًا.",
  "Rôle utilisateur non reconnu. Contactez l'administrateur.":
    "دور المستخدم غير معروف. يرجى التواصل مع المسؤول.",
  "Configuration serveur incomplète : SESSION_SECRET est absent. Copiez frontend/.env.example vers frontend/.env.local.":
    "إعداد الخادم غير مكتمل: SESSION_SECRET غير موجود. انسخ frontend/.env.example إلى frontend/.env.local.",
  "Requête invalide.": "طلب غير صالح.",
  "Adresse e-mail et mot de passe requis.":
    "البريد الإلكتروني وكلمة المرور مطلوبان.",
  "Identifiants invalides.": "بيانات الدخول غير صالحة.",
  "Connexion impossible pour le moment.":
    "تعذّر تسجيل الدخول في الوقت الحالي.",
};

/** Traduit une erreur connue en arabe ; sinon renvoie le message tel quel. */
export function localizeLoginError(
  message: string,
  language: Language,
): string {
  if (language !== "ar") return message;
  return Object.prototype.hasOwnProperty.call(
    AUTH_ERROR_TRANSLATIONS_AR,
    message,
  )
    ? AUTH_ERROR_TRANSLATIONS_AR[message]
    : message;
}
