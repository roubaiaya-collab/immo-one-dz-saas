"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import {
  DEFAULT_LANDING_LANGUAGE,
  LANDING_LANGUAGE_COOKIE,
  getLandingContent,
  getLandingDirection,
  getLandingNav,
  resolveLandingLanguage,
  type LandingContent,
  type LandingDirection,
  type LandingLanguage,
  type LandingNavItem,
} from "./content";

const LANGUAGE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

interface LandingLanguageContextValue {
  language: LandingLanguage;
  direction: LandingDirection;
  content: LandingContent;
  navItems: LandingNavItem[];
  setLanguage: (language: LandingLanguage) => void;
}

const LandingLanguageContext =
  createContext<LandingLanguageContextValue | null>(null);

function persistLanguageCookie(language: LandingLanguage) {
  if (typeof document === "undefined") return;
  const secure =
    typeof window !== "undefined" && window.location.protocol === "https:"
      ? "; secure"
      : "";
  document.cookie = `${LANDING_LANGUAGE_COOKIE}=${language}; path=/; max-age=${LANGUAGE_COOKIE_MAX_AGE}; samesite=lax${secure}`;
}

type ProviderProps = {
  initialLanguage?: LandingLanguage;
  children: ReactNode;
};

export function LandingLanguageProvider({
  initialLanguage = DEFAULT_LANDING_LANGUAGE,
  children,
}: ProviderProps) {
  const [language, setLanguageState] = useState<LandingLanguage>(() =>
    resolveLandingLanguage(initialLanguage),
  );
  const previousRootAttributes = useRef<{
    lang: string | null;
    dir: string | null;
  } | null>(null);

  const setLanguage = useCallback((next: LandingLanguage) => {
    const resolved = resolveLandingLanguage(next);
    setLanguageState(resolved);
    persistLanguageCookie(resolved);
  }, []);

  const content = useMemo(() => getLandingContent(language), [language]);
  const direction = useMemo(() => getLandingDirection(language), [language]);
  const navItems = useMemo(() => getLandingNav(language), [language]);

  // La langue choisie pilote aussi les attributs globaux du document pour
  // l'accessibilité et le sens de lecture. Les valeurs d'origine sont
  // restaurées en quittant l'accueil afin de ne pas affecter /login ni les
  // tableaux de bord.
  useEffect(() => {
    const root = document.documentElement;
    previousRootAttributes.current = {
      lang: root.getAttribute("lang"),
      dir: root.getAttribute("dir"),
    };

    return () => {
      const previous = previousRootAttributes.current;
      if (!previous) return;
      if (previous.lang === null) root.removeAttribute("lang");
      else root.setAttribute("lang", previous.lang);
      if (previous.dir === null) root.removeAttribute("dir");
      else root.setAttribute("dir", previous.dir);
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("lang", language);
    root.setAttribute("dir", direction);
  }, [language, direction]);

  const value = useMemo<LandingLanguageContextValue>(
    () => ({
      language,
      direction,
      content,
      navItems,
      setLanguage,
    }),
    [language, direction, content, navItems, setLanguage],
  );

  return (
    <LandingLanguageContext.Provider value={value}>
      <div
        className="landing-root min-h-screen"
        lang={language}
        dir={direction}
        data-landing-language={language}
      >
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-full focus:bg-brand focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
        >
          {content.a11y.skipToContent}
        </a>
        {children}
      </div>
    </LandingLanguageContext.Provider>
  );
}

export function useLandingLanguage(): LandingLanguageContextValue {
  const context = useContext(LandingLanguageContext);
  if (!context) {
    throw new Error(
      "useLandingLanguage doit être utilisé dans LandingLanguageProvider.",
    );
  }
  return context;
}

export function useLandingContent(): LandingContent {
  return useLandingLanguage().content;
}
