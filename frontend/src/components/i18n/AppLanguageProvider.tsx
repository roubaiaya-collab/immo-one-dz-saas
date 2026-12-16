"use client";

/**
 * Contexte de langue des espaces authentifiés.
 *
 * Monté par chaque layout de rôle (B2.1), avec la langue lue côté serveur.
 * Le provider ne rend aucun DOM : `lang`/`dir` sont posés par le layout, afin
 * que le rendu serveur et le premier rendu client soient identiques.
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";

import { writeLanguageCookie } from "@/lib/i18n/cookie";
import {
  getDirection,
  resolveLanguage,
  type Direction,
  type Language,
} from "@/lib/i18n/language";
import { getMessages, type CommonMessages } from "@/lib/i18n/messages";
import {
  getAppShellMessages,
  type AppShellMessages,
} from "@/lib/i18n/app-shell";

export interface AppLanguageContextValue {
  language: Language;
  direction: Direction;
  common: CommonMessages;
  shell: AppShellMessages;
  /** Change la langue sur action explicite : cookie, état, refresh serveur. */
  setLanguage: (next: Language) => void;
}

const AppLanguageContext = createContext<AppLanguageContextValue | null>(null);

type AppLanguageProviderProps = {
  /** Toujours fourni par le layout serveur : une omission doit casser le build. */
  initialLanguage: Language;
  children: ReactNode;
};

export function AppLanguageProvider({
  initialLanguage,
  children,
}: AppLanguageProviderProps): ReactElement {
  const router = useRouter();
  const [language, setLanguageState] = useState<Language>(() =>
    resolveLanguage(initialLanguage),
  );

  /**
   * Dernière langue explicitement demandée par l'utilisateur.
   *
   * Sert de garde anti-double-clic et de critère d'acceptation des valeurs
   * serveur. Elle ne décrit pas les composants serveur déjà rendus : le
   * payload RSC est accepté s'il confirme l'intention, ignoré sinon. Aucun
   * mécanisme ne force un composant serveur à changer depuis le client.
   */
  const intent = useRef<Language>(resolveLanguage(initialLanguage));

  const direction = getDirection(language);
  const common = getMessages(language);
  const shell = getAppShellMessages(language);

  useDocumentLanguage(language, direction);

  const setLanguage = useCallback(
    (next: Language) => {
      const resolved = resolveLanguage(next);

      // Clic sur la langue déjà active : aucun cookie, aucun refresh.
      if (resolved === intent.current) return;

      const previous = intent.current;
      intent.current = resolved;

      // Cookie refusé (stockage bloqué) : état inchangé, pas de refresh inutile.
      if (!writeLanguageCookie(resolved)) {
        intent.current = previous;
        return;
      }

      setLanguageState(resolved);
      router.refresh();
    },
    [router],
  );

  // Réconciliation : une valeur serveur n'est reprise que si elle confirme la
  // dernière intention. Un payload RSC périmé (rafale FR → AR → FR) est ignoré.
  useEffect(() => {
    const serverLanguage = resolveLanguage(initialLanguage);
    if (serverLanguage !== intent.current) return;

    setLanguageState((current) =>
      current === serverLanguage ? current : serverLanguage,
    );
  }, [initialLanguage]);

  const value = useMemo<AppLanguageContextValue>(
    () => ({ language, direction, common, shell, setLanguage }),
    [language, direction, common, shell, setLanguage],
  );

  return (
    <AppLanguageContext.Provider value={value}>
      {children}
    </AppLanguageContext.Provider>
  );
}

export function useAppLanguage(): AppLanguageContextValue {
  const context = useContext(AppLanguageContext);

  if (!context) {
    throw new Error(
      "useAppLanguage doit être utilisé dans AppLanguageProvider.",
    );
  }

  return context;
}

/**
 * Aligne les attributs du document sur la langue active.
 *
 * Cycle : capture unique de l'origine au montage, application à chaque
 * changement, restauration unique au démontage. Aucun cleanup n'est attaché à
 * l'effet dépendant de la langue : un changement de langue ne doit jamais
 * restaurer l'ancienne valeur.
 *
 * Sous StrictMode, React exécute setup → cleanup → setup : la garde
 * `original.current !== null` évite de recapturer un document déjà modifié.
 * Fast Refresh reste un cas best-effort : si React rejoue la capture sans avoir
 * exécuté le cleanup, l'état d'origine ne peut pas être garanti — c'est une
 * limite de l'outillage de développement, pas du comportement de production.
 */
function useDocumentLanguage(language: Language, direction: Direction) {
  const original = useRef<{ lang: string | null; dir: string | null } | null>(
    null,
  );

  useEffect(() => {
    if (original.current !== null) return;

    const root = document.documentElement;
    original.current = {
      lang: root.getAttribute("lang"),
      dir: root.getAttribute("dir"),
    };

    return () => {
      const saved = original.current;
      if (!saved) return;

      const rootElement = document.documentElement;

      if (saved.lang === null) rootElement.removeAttribute("lang");
      else rootElement.setAttribute("lang", saved.lang);

      if (saved.dir === null) rootElement.removeAttribute("dir");
      else rootElement.setAttribute("dir", saved.dir);

      original.current = null;
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;

    root.setAttribute("lang", language);
    root.setAttribute("dir", direction);
  }, [language, direction]);
}
