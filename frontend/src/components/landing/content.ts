/**
 * Contenu bilingue de la page d'accueil publique (français / arabe).
 *
 * Les traductions restent centralisées ici, sans dépendance i18n ni routes
 * préfixées par une locale. La langue initiale est résolue côté serveur à
 * partir d'un cookie afin d'éviter tout décalage d'hydratation.
 */

import {
  DEFAULT_LANGUAGE,
  LANGUAGES,
  LANGUAGE_COOKIE,
  getDirection,
  isLanguage,
  resolveLanguage,
  type Direction,
  type Language,
} from "@/lib/i18n/language";

export type LandingLanguage = Language;
export type LandingDirection = Direction;

export const DEFAULT_LANDING_LANGUAGE = DEFAULT_LANGUAGE;
export const LANDING_LANGUAGE_COOKIE = LANGUAGE_COOKIE;
export const LANDING_LANGUAGES: readonly LandingLanguage[] = LANGUAGES;

// Alias de compatibilité : les primitives de langue sont désormais partagées
// avec le reste de l'application, sans changer les imports historiques.
export {
  getDirection as getLandingDirection,
  isLanguage as isLandingLanguage,
  resolveLanguage as resolveLandingLanguage,
};

export interface LandingStat {
  label: string;
  value: string;
  hint: string;
}

export interface LandingTransaction {
  property: string;
  type: string;
  amount: string;
  status: string;
  tone?: "done" | "progress";
}

export interface DashboardContent {
  brand: string;
  brandSub: string;
  role?: string;
  nav: string[];
  greeting: string;
  subtitle: string;
  addProperty: string;
  stats: LandingStat[];
  chartTitle: string;
  chartLegend: string[];
  chartMonths: string[];
  chartSummary: string;
  nextVisit: {
    title: string;
    time: string;
    property: string;
    client: string;
  };
  recentTransactions: string;
  transactions: LandingTransaction[];
}

export interface FeatureItem {
  icon: string;
  title: string;
  description: string;
}

export interface BenefitItem {
  icon: string;
  title: string;
  description: string;
}

export interface PlanItem {
  name: string;
  tagline: string;
  price: string;
  features: string[];
  cta: string;
}

export interface FaqItem {
  question: string;
  answer: string;
}

export interface StepItem {
  number: string;
  title: string;
  description: string;
}

export interface LandingContent {
  meta: { title: string; description: string };
  a11y: { skipToContent: string };
  header: {
    brandHome: string;
    navLabel: string;
    mobileMenu: string;
    menuOpen: string;
    menuClose: string;
    language: string;
    languageNames: Record<LandingLanguage, string>;
    login: string;
    createSpace: string;
    nav: {
      home: string;
      features: string;
      solutions: string;
      pricing: string;
      contact: string;
      faq: string;
    };
  };
  hero: {
    eyebrow: string;
    title: string;
    description: string;
    primaryCta: string;
    secondaryCta: string;
    trustNote: string;
    imageAlt: string;
    demoLabel: string;
    demoNote: string;
    dashboard: DashboardContent;
  };
  benefits: { items: BenefitItem[] };
  features: {
    label: string;
    title: string;
    intro: string;
    items: FeatureItem[];
  };
  showcase: {
    label: string;
    title: string;
    description: string;
    points: string[];
    cta: string;
    imageAlt: string;
    overlayTitle: string;
    overlayNote: string;
  };
  how: { label: string; title: string; steps: StepItem[] };
  pricing: {
    label: string;
    title: string;
    intro: string;
    note: string;
    plans: PlanItem[];
  };
  faq: {
    label: string;
    title: string;
    description: string;
    cta: string;
    items: FaqItem[];
  };
  cta: { label: string; title: string; description: string; button: string };
  footer: {
    tagline: string;
    platformTitle: string;
    platformLinks: {
      home: string;
      features: string;
      solutions: string;
      pricing: string;
    };
    companyTitle: string;
    companyLinks: { about: string; contact: string; faq: string };
    accountTitle: string;
    accountLinks: { login: string; register: string; terms: string };
    country: string;
    copyright: string;
    legal: string;
    privacy: string;
    toConfigure: string;
  };
}

/**
 * Destinations réelles disponibles aujourd'hui.
 *
 * L'inscription autonome des agences est disponible sur `/register` ; les
 * mentions légales et la confidentialité restent volontairement non
 * configurées (affichées comme désactivées).
 */
export const landingLinks = {
  login: "/login",
  register: "/register",
  contact: "#contact",
  legal: null,
  privacy: null,
} as const;

export const landingAssets = {
  logo: "/logo-transparent.png",
  villa: "/real-estate.jpg",
} as const;

export function isConfiguredLink(
  href: string | null | undefined,
): href is string {
  return typeof href === "string" && href.length > 0;
}

export interface LandingNavItem {
  label: string;
  href: string;
}

export const landingContentByLanguage: Record<
  LandingLanguage,
  LandingContent
> = {
  fr: {
    meta: {
      title: "La gestion immobilière, simplement connectée",
      description:
        "IMMO ONE DZ centralise la gestion de votre agence, vos biens, vos clients et vos opérations dans un espace unique, pensé pour vous faire gagner du temps.",
    },
    a11y: {
      skipToContent: "Aller au contenu",
    },
    header: {
      brandHome: "IMMO ONE DZ — Accueil",
      navLabel: "Navigation principale",
      mobileMenu: "Menu mobile",
      menuOpen: "Ouvrir le menu",
      menuClose: "Fermer le menu",
      language: "Langue",
      languageNames: {
        fr: "Français",
        ar: "العربية",
      },
      login: "Connexion",
      createSpace: "Créer mon espace",
      nav: {
        home: "Accueil",
        features: "Fonctionnalités",
        solutions: "Solutions",
        pricing: "Tarifs",
        contact: "Contact",
        faq: "FAQ",
      },
    },
    hero: {
      eyebrow: "VOTRE PARTENAIRE IMMOBILIER",
      title: "Votre agence immobilière, simplifiée et connectée.",
      description:
        "IMMO ONE DZ centralise la gestion de votre agence, vos biens, vos clients et vos opérations dans un espace unique, pensé pour vous faire gagner du temps.",
      primaryCta: "Découvrir la plateforme",
      secondaryCta: "Voir les fonctionnalités",
      trustNote: "Conçu pour les agences immobilières en Algérie.",
      imageAlt: "Villa contemporaine de luxe en Algérie",
      demoLabel: "Aperçu de la plateforme",
      demoNote: "Un espace clair pour piloter votre activité.",
      dashboard: {
        brand: "IMMO ONE DZ",
        brandSub: "Espace agence",
        role: "Administrateur",
        nav: [
          "Tableau de bord",
          "Biens",
          "Clients",
          "Visites",
          "Transactions",
          "Paramètres",
        ],
        greeting: "Tableau de bord",
        subtitle: "Vue d'ensemble de votre activité",
        addProperty: "Ajouter un bien",
        stats: [
          { label: "Biens actifs", value: "128", hint: "+12 ce mois" },
          { label: "Clients", value: "84", hint: "+6 nouveaux" },
          { label: "Revenus", value: "4,2 M", hint: "DA ce mois" },
        ],
        chartTitle: "Activité mensuelle",
        chartLegend: ["Ventes", "Locations"],
        chartMonths: ["Jan", "Fév", "Mar", "Avr", "Mai", "Juin"],
        chartSummary:
          "Graphique montrant l'évolution des ventes et locations sur six mois.",
        nextVisit: {
          title: "Prochaine visite",
          time: "14:30",
          property: "Villa Hydra",
          client: "M. Benali",
        },
        recentTransactions: "Opérations récentes",
        transactions: [
          {
            property: "Appartement Centre",
            type: "Vente",
            amount: "24 M DA",
            status: "Finalisée",
            tone: "done",
          },
          {
            property: "Villa El Biar",
            type: "Location",
            amount: "180 K DA",
            status: "En cours",
            tone: "progress",
          },
        ],
      },
    },
    benefits: {
      items: [
        {
          icon: "portfolio",
          title: "Gestion centralisée de votre agence.",
          description: "Biens, clients et opérations réunis au même endroit.",
        },
        {
          icon: "team",
          title: "Une équipe bien organisée.",
          description: "Des rôles clairs et une collaboration fluide au quotidien.",
        },
        {
          icon: "workspace",
          title: "Une visibilité complète sur votre activité.",
          description:
            "Suivez vos performances et prenez les bonnes décisions.",
        },
      ],
    },
    features: {
      label: "FONCTIONNALITÉS",
      title: "Moins de dispersion.\nPlus de perspectives.",
      intro:
        "Les outils essentiels réunis dans un seul espace pour piloter votre agence avec clarté.",
      items: [
        {
          icon: "building",
          title: "Gestion des biens",
          description:
            "Centralisez vos biens immobiliers et gardez une vue claire sur votre portefeuille.",
        },
        {
          icon: "users",
          title: "Gestion des clients",
          description:
            "Organisez vos contacts et suivez chaque relation commerciale.",
        },
        {
          icon: "transactions",
          title: "Suivi des transactions",
          description:
            "Gardez une visibilité sur les ventes, locations et opérations.",
        },
        {
          icon: "team",
          title: "Gestion des utilisateurs",
          description:
            "Organisez votre équipe et attribuez les responsabilités.",
        },
        {
          icon: "chart",
          title: "Tableaux de bord",
          description:
            "Suivez les performances et les indicateurs essentiels.",
        },
        {
          icon: "calendar",
          title: "Communication simplifiée",
          description:
            "Facilitez le suivi des échanges et la collaboration.",
        },
      ],
    },
    showcase: {
      label: "UNE NOUVELLE FAÇON DE GÉRER",
      title: "Votre expertise terrain.\nNotre simplicité digitale.",
      description:
        "Concentrez-vous sur votre métier. IMMO ONE DZ vous accompagne dans la gestion quotidienne de votre agence avec des outils pensés pour votre activité.",
      points: [
        "Centralisation de votre activité.",
        "Gestion simplifiée des opérations.",
        "Visibilité sur vos performances.",
      ],
      cta: "Découvrir nos solutions",
      imageAlt: "Villa moderne de luxe avec architecture contemporaine",
      overlayTitle: "Un espace pensé pour votre agence",
      overlayNote: "Simple, élégant, efficace.",
    },
    how: {
      label: "COMMENT ÇA MARCHE",
      title: "Un nouveau départ, en trois étapes.",
      steps: [
        {
          number: "01",
          title: "Créez votre espace",
          description:
            "Configurez votre agence et préparez votre environnement de travail.",
        },
        {
          number: "02",
          title: "Personnalisez votre activité",
          description: "Ajoutez vos biens, vos clients et votre équipe.",
        },
        {
          number: "03",
          title: "Démarrez sereinement",
          description: "Gérez votre activité depuis un espace centralisé.",
        },
      ],
    },
    pricing: {
      label: "TARIFS",
      title: "L'espace qui fait grandir votre agence.",
      intro:
        "Une solution adaptée à chaque étape de votre développement.",
      note: "Les tarifs sont adaptés aux besoins de votre agence. Contactez-nous pour une offre personnalisée.",
      plans: [
        {
          name: "Starter",
          tagline:
            "Pour les agences qui démarrent avec les outils essentiels.",
          price: "Sur mesure",
          features: [
            "Gestion des biens",
            "Gestion des clients",
            "Gestion des contacts",
            "Fonctionnalités essentielles",
          ],
          cta: "Découvrir l'offre",
        },
        {
          name: "Pro",
          tagline:
            "Pour les équipes qui veulent piloter et collaborer efficacement.",
          price: "Sur mesure",
          features: [
            "Gestion des biens",
            "Gestion des clients",
            "Gestion d'équipe",
            "Suivi des performances",
            "Fonctionnalités avancées",
          ],
          cta: "Choisir cette offre",
        },
        {
          name: "Enterprise",
          tagline:
            "Pour les agences en croissance et les organisations multi-agences.",
          price: "Sur mesure",
          features: [
            "Gestion avancée",
            "Organisation d'équipe",
            "Fonctionnalités étendues",
            "Accompagnement dédié",
          ],
          cta: "En savoir plus",
        },
      ],
    },
    faq: {
      label: "TOUT COMMENCE PAR LA CLARTÉ",
      title: "Tout commence\npar la clarté.",
      description:
        "Les réponses aux questions que vous vous posez avant de commencer.",
      cta: "Nous contacter",
      items: [
        {
          question: "À qui s'adresse IMMO ONE DZ ?",
          answer:
            "IMMO ONE DZ est conçu pour les agences immobilières en Algérie qui souhaitent centraliser leur gestion, organiser leur équipe et suivre leur activité depuis un espace unique.",
        },
        {
          question: "Puis-je gérer plusieurs collaborateurs ?",
          answer:
            "Oui. La plateforme permet d'organiser votre équipe, d'attribuer des rôles et de collaborer efficacement selon les besoins de votre agence.",
        },
        {
          question: "Comment fonctionne l'offre adaptée à mon agence ?",
          answer:
            "Nous proposons des formules adaptées à la taille et aux objectifs de votre agence. Contactez-nous pour définir l'offre la plus appropriée.",
        },
        {
          question: "Comment démarrer avec IMMO ONE DZ ?",
          answer:
            "Créez votre espace, configurez votre agence, puis ajoutez vos biens et vos clients. Notre équipe vous accompagne pour une prise en main sereine.",
        },
      ],
    },
    cta: {
      label: "PRÊT À COMMENCER",
      title: "Plus proche de vos clients.\nPlus loin dans vos projets.",
      description:
        "Centralisez votre agence et avancez avec une vision plus claire de votre activité.",
      button: "Accéder à mon espace",
    },
    footer: {
      tagline:
        "La plateforme de gestion immobilière pensée pour les agences en Algérie.",
      platformTitle: "Découvrir",
      platformLinks: {
        home: "Accueil",
        features: "Fonctionnalités",
        solutions: "Solutions",
        pricing: "Tarifs",
      },
      companyTitle: "À propos",
      companyLinks: {
        about: "Qui sommes-nous",
        contact: "Contact",
        faq: "FAQ",
      },
      accountTitle: "Entreprise",
      accountLinks: {
        login: "Connexion",
        register: "Accéder à la plateforme",
        terms: "Conditions d'utilisation",
      },
      country: "Algérie",
      copyright: "© 2026 IMMO ONE DZ. Tous droits réservés.",
      legal: "Mentions légales",
      privacy: "Politique de confidentialité",
      toConfigure: "À configurer",
    },
  },
  ar: {
    meta: {
      title: "إدارة عقاراتك، بكل بساطة وتكامل",
      description:
        "تجمع IMMO ONE DZ إدارة وكالتك وعقاراتك وعملائك وعملياتك في مساحة واحدة، مصممة لتوفير وقتك.",
    },
    a11y: {
      skipToContent: "الانتقال إلى المحتوى",
    },
    header: {
      brandHome: "IMMO ONE DZ — الصفحة الرئيسية",
      navLabel: "التنقل الرئيسي",
      mobileMenu: "قائمة الهاتف",
      menuOpen: "فتح القائمة",
      menuClose: "إغلاق القائمة",
      language: "اللغة",
      languageNames: {
        fr: "Français",
        ar: "العربية",
      },
      login: "تسجيل الدخول",
      createSpace: "إنشاء مساحتي",
      nav: {
        home: "الرئيسية",
        features: "الميزات",
        solutions: "الحلول",
        pricing: "الأسعار",
        contact: "اتصال",
        faq: "الأسئلة الشائعة",
      },
    },
    hero: {
      eyebrow: "شريكك العقاري",
      title: "وكالتك العقارية، أكثر بساطة وترابطًا.",
      description:
        "تجمع IMMO ONE DZ إدارة وكالتك وعقاراتك وعملائك وعملياتك في مساحة واحدة، مصممة لتوفير وقتك.",
      primaryCta: "اكتشف المنصة",
      secondaryCta: "استعرض الميزات",
      trustNote: "مصممة للوكالات العقارية في الجزائر.",
      imageAlt: "فيلا فاخرة عصرية في الجزائر",
      demoLabel: "لمحة عن المنصة",
      demoNote: "مساحة واضحة لإدارة نشاطك.",
      dashboard: {
        brand: "IMMO ONE DZ",
        brandSub: "مساحة الوكالة",
        role: "المسؤول",
        nav: [
          "لوحة التحكم",
          "العقارات",
          "العملاء",
          "الزيارات",
          "المعاملات",
          "الإعدادات",
        ],
        greeting: "لوحة التحكم",
        subtitle: "نظرة عامة على نشاطك",
        addProperty: "إضافة عقار",
        stats: [
          { label: "العقارات النشطة", value: "128", hint: "+12 هذا الشهر" },
          { label: "العملاء", value: "84", hint: "+6 جدد" },
          { label: "الإيرادات", value: "4.2 مليون", hint: "دج هذا الشهر" },
        ],
        chartTitle: "النشاط الشهري",
        chartLegend: ["المبيعات", "الإيجارات"],
        chartMonths: ["جانفي", "فيفري", "مارس", "أفريل", "ماي", "جوان"],
        chartSummary:
          "رسم بياني يوضح تطور المبيعات والإيجارات على مدى ستة أشهر.",
        nextVisit: {
          title: "الزيارة القادمة",
          time: "14:30",
          property: "فيلا حيدرة",
          client: "السيد بنعلي",
        },
        recentTransactions: "العمليات الأخيرة",
        transactions: [
          {
            property: "شقة المركز",
            type: "بيع",
            amount: "24 مليون دج",
            status: "مكتملة",
            tone: "done",
          },
          {
            property: "فيلا الأبيار",
            type: "إيجار",
            amount: "180 ألف دج",
            status: "قيد التنفيذ",
            tone: "progress",
          },
        ],
      },
    },
    benefits: {
      items: [
        {
          icon: "portfolio",
          title: "إدارة مركزية لوكالتك.",
          description: "العقارات والعملاء والعمليات في مكان واحد.",
        },
        {
          icon: "team",
          title: "فريق منظم بفعالية.",
          description: "أدوار واضحة وتعاون سلس في العمل اليومي.",
        },
        {
          icon: "workspace",
          title: "رؤية شاملة لنشاطك.",
          description: "تابع أداءك واتخذ القرارات المناسبة.",
        },
      ],
    },
    features: {
      label: "الميزات",
      title: "أقل تشتتًا.\nآفاق أوسع.",
      intro:
        "الأدوات الأساسية مجتمعة في مساحة واحدة لإدارة وكالتك بوضوح.",
      items: [
        {
          icon: "building",
          title: "إدارة العقارات",
          description:
            "اجمع عقاراتك العقارية واحصل على رؤية واضحة لمحفظتك.",
        },
        {
          icon: "users",
          title: "إدارة العملاء",
          description: "نظّم جهات اتصالك وتابع كل علاقة تجارية.",
        },
        {
          icon: "transactions",
          title: "متابعة المعاملات",
          description:
            "احصل على رؤية واضحة للمبيعات والإيجارات والعمليات.",
        },
        {
          icon: "team",
          title: "إدارة المستخدمين",
          description: "نظّم فريقك ووزّع المسؤوليات.",
        },
        {
          icon: "chart",
          title: "لوحات المعلومات",
          description: "تابع الأداء والمؤشرات الأساسية.",
        },
        {
          icon: "calendar",
          title: "تواصل مبسط",
          description: "سهّل متابعة المحادثات والتعاون.",
        },
      ],
    },
    showcase: {
      label: "طريقة جديدة للإدارة",
      title: "خبرتك الميدانية.\nبساطتنا الرقمية.",
      description:
        "ركّز على عملك. ترافقك IMMO ONE DZ في الإدارة اليومية لوكالتك بأدوات مصممة لنشاطك.",
      points: [
        "تجميع نشاطك في مكان واحد.",
        "إدارة مبسطة للعمليات.",
        "رؤية واضحة لأدائك.",
      ],
      cta: "اكتشف حلولنا",
      imageAlt: "فيلا عصرية فاخرة بتصميم معماري حديث",
      overlayTitle: "مساحة مصممة لوكالتك",
      overlayNote: "بسيطة، أنيقة، فعالة.",
    },
    how: {
      label: "كيف تعمل المنصة",
      title: "بداية جديدة، في ثلاث خطوات.",
      steps: [
        {
          number: "01",
          title: "أنشئ مساحتك",
          description: "قم بإعداد وكالتك وتجهيز بيئة عملك.",
        },
        {
          number: "02",
          title: "خصّص نشاطك",
          description: "أضف عقاراتك وعملاءك وفريقك.",
        },
        {
          number: "03",
          title: "ابدأ بثقة",
          description: "أدر نشاطك من مساحة مركزية.",
        },
      ],
    },
    pricing: {
      label: "الأسعار",
      title: "المساحة التي تنمّي وكالتك.",
      intro: "حل مناسب لكل مرحلة من مراحل تطورك.",
      note: "تُكيَّف الأسعار مع احتياجات وكالتك. تواصل معنا للحصول على عرض مخصص.",
      plans: [
        {
          name: "الأساسي",
          tagline: "للوكالات التي تبدأ بالأدوات الأساسية.",
          price: "مخصص",
          features: [
            "إدارة العقارات",
            "إدارة العملاء",
            "إدارة جهات الاتصال",
            "الميزات الأساسية",
          ],
          cta: "اكتشف العرض",
        },
        {
          name: "الفريق",
          tagline: "للفرق التي ترغب في الإدارة والتعاون بفعالية.",
          price: "مخصص",
          features: [
            "إدارة العقارات",
            "إدارة العملاء",
            "إدارة الفريق",
            "متابعة الأداء",
            "ميزات متقدمة",
          ],
          cta: "اختر هذا العرض",
        },
        {
          name: "الشبكة",
          tagline: "للوكالات النامية والمؤسسات متعددة الوكالات.",
          price: "مخصص",
          features: [
            "إدارة متقدمة",
            "تنظيم الفريق",
            "ميزات موسعة",
            "مرافقة مخصصة",
          ],
          cta: "اعرف المزيد",
        },
      ],
    },
    faq: {
      label: "كل شيء يبدأ بالوضوح",
      title: "كل شيء يبدأ\nبالوضوح.",
      description: "إجابات عن الأسئلة التي تطرحها قبل البدء.",
      cta: "تواصل معنا",
      items: [
        {
          question: "لمن صممت IMMO ONE DZ؟",
          answer:
            "صُممت IMMO ONE DZ للوكالات العقارية في الجزائر التي ترغب في مركزة إدارتها وتنظيم فريقها ومتابعة نشاطها من مساحة واحدة.",
        },
        {
          question: "هل يمكنني إدارة عدة متعاونين؟",
          answer:
            "نعم. تتيح المنصة تنظيم فريقك وتعيين الأدوار والتعاون بفعالية وفق احتياجات وكالتك.",
        },
        {
          question: "كيف يعمل العرض المخصص لوكالتي؟",
          answer:
            "نقدم صيغًا تتلاءم مع حجم وكالتك وأهدافها. تواصل معنا لتحديد العرض الأنسب.",
        },
        {
          question: "كيف أبدأ مع IMMO ONE DZ؟",
          answer:
            "أنشئ مساحتك، وأعدّ وكالتك، ثم أضف عقاراتك وعملاءك. يرافقك فريقنا لبداية مطمئنة.",
        },
      ],
    },
    cta: {
      label: "جاهز للبدء",
      title: "أقرب إلى عملائك.\nأبعد في مشاريعك.",
      description:
        "اجمع إدارة وكالتك وتقدّم برؤية أوضح لنشاطك.",
      button: "الدخول إلى مساحتي",
    },
    footer: {
      tagline: "منصة إدارة العقارات المصممة للوكالات في الجزائر.",
      platformTitle: "اكتشف",
      platformLinks: {
        home: "الرئيسية",
        features: "الميزات",
        solutions: "الحلول",
        pricing: "الأسعار",
      },
      companyTitle: "حول",
      companyLinks: {
        about: "من نحن",
        contact: "اتصل بنا",
        faq: "الأسئلة الشائعة",
      },
      accountTitle: "المؤسسة",
      accountLinks: {
        login: "تسجيل الدخول",
        register: "الدخول إلى المنصة",
        terms: "شروط الاستخدام",
      },
      country: "الجزائر",
      copyright: "© 2026 IMMO ONE DZ. جميع الحقوق محفوظة.",
      legal: "الإشعارات القانونية",
      privacy: "سياسة الخصوصية",
      toConfigure: "قيد الإعداد",
    },
  },
};

export function getLandingContent(language: LandingLanguage): LandingContent {
  return landingContentByLanguage[language];
}

export function getLandingNav(language: LandingLanguage): LandingNavItem[] {
  const nav = getLandingContent(language).header.nav;
  return [
    { label: nav.home, href: "#accueil" },
    { label: nav.features, href: "#fonctionnalites" },
    { label: nav.solutions, href: "#solutions" },
    { label: nav.pricing, href: "#tarifs" },
    { label: nav.contact, href: "#contact" },
    { label: nav.faq, href: "#faq" },
  ];
}

/** Contenu français par défaut, conservé pour les usages existants. */
export const landingContent = landingContentByLanguage.fr;

/** Navigation principale française, partagée par le header desktop et mobile. */
export const landingNav: LandingNavItem[] = getLandingNav("fr");
