/**
 * Vocabulaire de la coquille authentifiée (navigation, en-tête, compte).
 *
 * Ce module ne contient aucun libellé de page métier : les dictionnaires de
 * domaine (admin, manager, agent) arrivent avec leurs lots respectifs.
 *
 * Les libellés de rôle sont une copie de **présentation**. `ROLE_LABEL` dans
 * `lib/auth/roles.ts` reste la référence d'authentification et ne doit pas
 * être modifié : on n'importe ici que le type `UserRole`, effacé au build.
 */

import type { UserRole } from "@/lib/auth/roles";
import type { Language } from "./language";

export type AdminNavKey =
  | "dashboard"
  | "employees"
  | "roles"
  | "agencyProfile"
  | "subscription"
  | "reports";

export type ManagerNavKey =
  | "dashboard"
  | "agents"
  | "statistics"
  | "properties"
  | "clients"
  | "visits";

export type AgentNavKey =
  | "dashboard"
  | "clients"
  | "properties"
  | "recommendations"
  | "calendar"
  | "notifications"
  | "profile";

export interface AppShellMessages {
  language: {
    /** aria-label du groupe de boutons de langue. */
    groupLabel: string;
  };
  roles: Record<UserRole, string>;
  menu: {
    open: string;
    close: string;
  };
  search: {
    label: string;
    placeholder: string;
  };
  account: {
    notifications: string;
    profile: string;
    logout: string;
    logoutTitle: string;
    loggingOut: string;
    logoutError: string;
  };
  navigation: {
    admin: {
      /** aria-label du <nav>. */
      label: string;
      sectionTitle: string;
      spaceLabel: string;
      items: Record<AdminNavKey, string>;
    };
    manager: {
      label: string;
      items: Record<ManagerNavKey, string>;
    };
    agent: {
      label: string;
      items: Record<AgentNavKey, string>;
    };
  };
}

/**
 * Autonymes : ils ne dépendent pas de la langue active, donc ils vivent hors
 * du dictionnaire (sinon la même valeur serait dupliquée dans les deux branches).
 */
export const LANGUAGE_NAMES: Record<Language, string> = {
  fr: "Français",
  ar: "العربية",
};

/** Codes courts techniques affichés par la variante compacte. */
export const LANGUAGE_SHORT: Record<Language, string> = {
  fr: "FR",
  ar: "AR",
};

export const ADMIN_NAV_KEYS: readonly AdminNavKey[] = [
  "dashboard",
  "employees",
  "roles",
  "agencyProfile",
  "subscription",
  "reports",
];

export const MANAGER_NAV_KEYS: readonly ManagerNavKey[] = [
  "dashboard",
  "agents",
  "statistics",
  "properties",
  "clients",
  "visits",
];

export const AGENT_NAV_KEYS: readonly AgentNavKey[] = [
  "dashboard",
  "clients",
  "properties",
  "recommendations",
  "calendar",
  "notifications",
  "profile",
];

export const appShellMessages: Record<Language, AppShellMessages> = {
  fr: {
    language: {
      groupLabel: "Langue",
    },
    roles: {
      super_admin: "Super administrateur",
      admin: "Administrateur d'agence",
      manager: "Manager",
      agent: "Agent",
    },
    menu: {
      open: "Ouvrir le menu",
      close: "Fermer le menu",
    },
    search: {
      label: "Rechercher",
      placeholder: "Rechercher...",
    },
    account: {
      notifications: "Notifications",
      profile: "Profil",
      logout: "Déconnexion",
      logoutTitle: "Se déconnecter",
      loggingOut: "Déconnexion…",
      logoutError: "La déconnexion a échoué. Réessayez.",
    },
    navigation: {
      admin: {
        label: "Navigation administrateur",
        sectionTitle: "MENU PRINCIPAL",
        spaceLabel: "Espace administration",
        items: {
          dashboard: "Tableau de bord",
          employees: "Employés",
          roles: "Rôles et permissions",
          agencyProfile: "Profil de l'agence",
          subscription: "Abonnement",
          reports: "Signalements",
        },
      },
      manager: {
        label: "Navigation manager",
        items: {
          dashboard: "Dashboard",
          agents: "Suivi des agents",
          statistics: "Statistiques",
          properties: "Biens immobiliers",
          clients: "Clients et demandes",
          visits: "Visites et calendrier",
        },
      },
      agent: {
        label: "Navigation agent",
        items: {
          dashboard: "Dashboard",
          clients: "Mes clients",
          properties: "Mes biens",
          recommendations: "Recommandations IA",
          calendar: "Calendrier & visites",
          notifications: "Notifications",
          profile: "Mon profil",
        },
      },
    },
  },
  ar: {
    language: {
      groupLabel: "اللغة",
    },
    roles: {
      super_admin: "مسؤول أعلى",
      admin: "مسؤول الوكالة",
      manager: "مدير",
      agent: "وكيل",
    },
    menu: {
      open: "فتح القائمة",
      close: "إغلاق القائمة",
    },
    search: {
      label: "بحث",
      placeholder: "ابحث...",
    },
    account: {
      notifications: "الإشعارات",
      profile: "الملف الشخصي",
      logout: "تسجيل الخروج",
      logoutTitle: "تسجيل الخروج",
      loggingOut: "جارٍ تسجيل الخروج…",
      logoutError: "فشل تسجيل الخروج. حاول مرة أخرى.",
    },
    navigation: {
      admin: {
        label: "تنقل المسؤول",
        sectionTitle: "القائمة الرئيسية",
        spaceLabel: "مساحة الإدارة",
        items: {
          dashboard: "لوحة التحكم",
          employees: "الموظفون",
          roles: "الأدوار والصلاحيات",
          agencyProfile: "ملف الوكالة",
          subscription: "الاشتراك",
          reports: "الإبلاغات",
        },
      },
      manager: {
        label: "تنقل المدير",
        items: {
          dashboard: "لوحة التحكم",
          agents: "متابعة الوكلاء",
          statistics: "الإحصائيات",
          properties: "العقارات",
          clients: "العملاء والطلبات",
          visits: "الزيارات والتقويم",
        },
      },
      agent: {
        label: "تنقل الوكيل",
        items: {
          dashboard: "لوحة التحكم",
          clients: "عملائي",
          properties: "عقاراتي",
          recommendations: "توصيات الذكاء الاصطناعي",
          calendar: "التقويم والزيارات",
          notifications: "الإشعارات",
          profile: "ملفي الشخصي",
        },
      },
    },
  },
};

/** Récupère les libellés de coquille pour une langue donnée. */
export function getAppShellMessages(language: Language): AppShellMessages {
  return appShellMessages[language];
}
