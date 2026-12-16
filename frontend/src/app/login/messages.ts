/**
 * Contenu bilingue de la page de connexion.
 *
 * Ce dictionnaire reste propre à /login : il ne contient que les libellés de
 * cet écran. Les primitives de langue et le vocabulaire commun sont partagés
 * via `@/lib/i18n`.
 */

import type { Language } from "@/lib/i18n/language";

export interface LoginMessages {
  metaTitle: string;
  tagline: string;
  title: string;
  subtitle: string;
  emailLabel: string;
  emailPlaceholder: string;
  passwordLabel: string;
  passwordPlaceholder: string;
  showPassword: string;
  hidePassword: string;
  submit: string;
  submitting: string;
  footnote: string;
  backHome: string;
  requiredError: string;
  invalidEmailError: string;
  authError: string;
  networkError: string;
}

export const loginMessages: Record<Language, LoginMessages> = {
  fr: {
    metaTitle: "Connexion — IMMO ONE DZ",
    tagline: "Plateforme de gestion immobilière",
    title: "Connexion",
    subtitle: "Accédez à votre espace selon votre rôle.",
    emailLabel: "Adresse e-mail",
    emailPlaceholder: "vous@agence.dz",
    passwordLabel: "Mot de passe",
    passwordPlaceholder: "Votre mot de passe",
    showPassword: "Afficher le mot de passe",
    hidePassword: "Masquer le mot de passe",
    submit: "Se connecter",
    submitting: "Connexion…",
    footnote:
      "Accès réservé aux comptes agence. La session est conservée dans un cookie sécurisé, jamais accessible au JavaScript du navigateur.",
    backHome: "Retour à l'accueil",
    requiredError: "Renseignez votre adresse e-mail et votre mot de passe.",
    invalidEmailError: "Saisissez une adresse e-mail valide.",
    authError: "Connexion impossible. Réessayez.",
    networkError:
      "Impossible de joindre le serveur. Vérifiez votre connexion et réessayez.",
  },
  ar: {
    metaTitle: "تسجيل الدخول — IMMO ONE DZ",
    tagline: "منصة إدارة العقارات",
    title: "تسجيل الدخول",
    subtitle: "ادخل إلى مساحتك حسب دورك.",
    emailLabel: "البريد الإلكتروني",
    emailPlaceholder: "vous@agence.dz",
    passwordLabel: "كلمة المرور",
    passwordPlaceholder: "أدخل كلمة المرور",
    showPassword: "إظهار كلمة المرور",
    hidePassword: "إخفاء كلمة المرور",
    submit: "تسجيل الدخول",
    submitting: "جارٍ تسجيل الدخول…",
    footnote:
      "الوصول مخصص لحسابات الوكالات. تُحفظ الجلسة في ملف تعريف ارتباط آمن، لا يمكن لجافاسكريبت المتصفح الوصول إليه.",
    backHome: "العودة إلى الصفحة الرئيسية",
    requiredError: "يرجى إدخال بريدك الإلكتروني وكلمة المرور.",
    invalidEmailError: "يرجى إدخال بريد إلكتروني صالح.",
    authError: "تعذّر تسجيل الدخول. يرجى المحاولة مرة أخرى.",
    networkError: "تعذّر الاتصال بالخادم. تحقّق من اتصالك وحاول مرة أخرى.",
  },
};

export function getLoginMessages(language: Language): LoginMessages {
  return loginMessages[language];
}
