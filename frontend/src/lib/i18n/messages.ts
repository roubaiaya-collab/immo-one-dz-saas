/**
 * Dictionnaire commun minimal (français / arabe).
 *
 * Il ne contient que le vocabulaire d'interface réutilisable par plusieurs
 * écrans : actions, états, navigation et rôles. Les contenus métier restent
 * dans les dictionnaires de leur domaine (par exemple le contenu de la page
 * d'accueil).
 */

import type { Language } from "./language";

export interface CommonMessages {
  actions: {
    save: string;
    cancel: string;
    close: string;
    edit: string;
    delete: string;
    search: string;
  };
  states: {
    loading: string;
    error: string;
    success: string;
    noResults: string;
  };
  navigation: {
    home: string;
    logout: string;
  };
  roles: {
    administrator: string;
    manager: string;
    agent: string;
  };
}

export const commonMessages: Record<Language, CommonMessages> = {
  fr: {
    actions: {
      save: "Enregistrer",
      cancel: "Annuler",
      close: "Fermer",
      edit: "Modifier",
      delete: "Supprimer",
      search: "Rechercher",
    },
    states: {
      loading: "Chargement…",
      error: "Une erreur est survenue",
      success: "Opération réussie",
      noResults: "Aucun résultat",
    },
    navigation: {
      home: "Accueil",
      logout: "Déconnexion",
    },
    roles: {
      administrator: "Administrateur",
      manager: "Manager",
      agent: "Agent",
    },
  },
  ar: {
    actions: {
      save: "حفظ",
      cancel: "إلغاء",
      close: "إغلاق",
      edit: "تعديل",
      delete: "حذف",
      search: "بحث",
    },
    states: {
      loading: "جارٍ التحميل…",
      error: "حدث خطأ",
      success: "تمت العملية بنجاح",
      noResults: "لا توجد نتائج",
    },
    navigation: {
      home: "الرئيسية",
      logout: "تسجيل الخروج",
    },
    roles: {
      administrator: "مسؤول",
      manager: "مدير",
      agent: "وكيل",
    },
  },
};

/** Récupère les messages communs pour une langue donnée. */
export function getMessages(language: Language): CommonMessages {
  return commonMessages[language];
}
