"use client";

import { useEffect, useId, useRef, useState } from "react";

import { CtaLink } from "./CtaLink";
import { landingLinks } from "./content";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { useLandingLanguage } from "./LandingLanguageContext";
import { LandingIcon } from "./LandingIcon";

export type NavItem = {
  label: string;
  href: string;
};

type Props = {
  navItems: NavItem[];
};

export function MobileMenu({ navItems }: Props) {
  const { content } = useLandingLanguage();
  const { header } = content;
  const panelId = useId();
  const toggleRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;

    const panel = panelRef.current;
    const firstFocusable = panel?.querySelector<HTMLElement>("a, button");
    firstFocusable?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        toggleRef.current?.focus();
      }
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div className="xl:hidden">
      <button
        ref={toggleRef}
        data-testid="mobile-menu-toggle"
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={open ? header.menuClose : header.menuOpen}
        onClick={() => setOpen((value) => !value)}
        className="grid h-11 w-11 place-items-center rounded-full border border-brand/15 bg-white/60 text-brand transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <LandingIcon name={open ? "close" : "menu"} size={22} />
      </button>

      {open ? (
        <div
          ref={panelRef}
          data-testid="mobile-menu-panel"
          id={panelId}
          className="motion-panel absolute inset-x-0 top-full z-40 max-h-[calc(100dvh-5rem)] overflow-y-auto border-b border-line bg-surface px-5 pb-7 pt-4 shadow-2xl shadow-brand/10 xl:hidden"
        >
          <nav aria-label={header.mobileMenu}>
            <ul className="grid gap-1">
              {navItems.map((item) => (
                <li key={item.href}>
                  <a
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className="flex min-h-11 items-center rounded-xl px-3 text-base font-medium text-brand transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div className="mt-5 border-t border-line pt-4">
            <p className="mb-3 text-xs font-bold uppercase tracking-[0.14em] text-muted">
              {header.language}
            </p>
            <LanguageSwitcher variant="mobile" className="mb-4" />
            <CtaLink
              href={landingLinks.login}
              variant="primary"
              size="md"
              className="w-full"
            >
              {header.login}
            </CtaLink>
            <CtaLink
              href={landingLinks.register}
              variant="outline"
              size="md"
              className="mt-2 w-full"
            >
              {header.createSpace}
            </CtaLink>
          </div>
        </div>
      ) : null}
    </div>
  );
}
