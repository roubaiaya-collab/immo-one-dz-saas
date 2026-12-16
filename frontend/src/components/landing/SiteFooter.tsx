"use client";

import Image from "next/image";
import Link from "next/link";

import {
  isConfiguredLink,
  landingAssets,
  landingLinks,
} from "./content";
import { useLandingContent } from "./LandingLanguageContext";

type FooterLink = { label: string; href: string | null };

const linkClass =
  "rounded text-sm text-brand/75 transition-colors hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

function FooterLinkItem({
  link,
  toConfigure,
}: {
  link: FooterLink;
  toConfigure: string;
}) {
  if (!isConfiguredLink(link.href)) {
    return (
      <span
        className="text-sm text-brand/40"
        aria-disabled="true"
        title={toConfigure}
      >
        {link.label}
      </span>
    );
  }

  if (link.href.startsWith("#")) {
    return (
      <a href={link.href} className={linkClass}>
        {link.label}
      </a>
    );
  }

  return (
    <Link href={link.href} className={linkClass}>
      {link.label}
    </Link>
  );
}

export function SiteFooter() {
  const { footer } = useLandingContent();

  const discoverLinks: FooterLink[] = [
    { label: footer.platformLinks.home, href: "#accueil" },
    { label: footer.platformLinks.features, href: "#fonctionnalites" },
    { label: footer.platformLinks.solutions, href: "#solutions" },
    { label: footer.platformLinks.pricing, href: "#tarifs" },
  ];

  const aboutLinks: FooterLink[] = [
    { label: footer.companyLinks.about, href: "#solutions" },
    { label: footer.companyLinks.contact, href: "#contact" },
    { label: footer.companyLinks.faq, href: "#faq" },
  ];

  const accountLinks: FooterLink[] = [
    { label: footer.accountLinks.login, href: landingLinks.login },
    { label: footer.accountLinks.register, href: landingLinks.register },
    { label: footer.accountLinks.terms, href: landingLinks.legal },
  ];

  return (
    <footer className="relative mt-16 overflow-hidden border-t border-brand/10 bg-surface sm:mt-20">
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-accent/40 to-transparent"
      />
      <div className="mx-auto w-full max-w-[84rem] px-5 py-12 sm:px-8 sm:py-14 lg:px-10">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.3fr_0.7fr_0.7fr_0.8fr]">
          <div>
            <Link
              href="/"
              aria-label="IMMO ONE DZ"
              className="inline-flex rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
            >
              <Image
                src={landingAssets.logo}
                alt="IMMO ONE DZ"
                width={240}
                height={135}
                className="h-12 w-auto object-contain"
              />
            </Link>
            <p className="mt-5 max-w-xs text-sm leading-[1.8] text-muted">
              {footer.tagline}
            </p>
          </div>

          <nav aria-label={footer.platformTitle}>
            <h2 className="text-[0.7rem] font-bold uppercase tracking-[0.18em] text-accent-ink">
              {footer.platformTitle}
            </h2>
            <ul className="mt-5 space-y-3">
              {discoverLinks.map((link) => (
                <li key={link.label}>
                  <FooterLinkItem link={link} toConfigure={footer.toConfigure} />
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label={footer.companyTitle}>
            <h2 className="text-[0.7rem] font-bold uppercase tracking-[0.18em] text-accent-ink">
              {footer.companyTitle}
            </h2>
            <ul className="mt-5 space-y-3">
              {aboutLinks.map((link) => (
                <li key={link.label}>
                  <FooterLinkItem link={link} toConfigure={footer.toConfigure} />
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label={footer.accountTitle}>
            <h2 className="text-[0.7rem] font-bold uppercase tracking-[0.18em] text-accent-ink">
              {footer.accountTitle}
            </h2>
            <ul className="mt-5 space-y-3">
              {accountLinks.map((link) => (
                <li key={link.label}>
                  <FooterLinkItem link={link} toConfigure={footer.toConfigure} />
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <div className="mt-12 flex flex-col gap-4 border-t border-brand/10 pt-6 text-xs text-muted sm:flex-row sm:items-center sm:justify-between">
          <p>{footer.copyright}</p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <span>{footer.country}</span>
            {isConfiguredLink(landingLinks.legal) ? (
              <a
                href={landingLinks.legal}
                className="rounded text-brand/70 hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                {footer.legal}
              </a>
            ) : (
              <span className="text-brand/40" title={footer.toConfigure}>
                {footer.legal}
              </span>
            )}
            {isConfiguredLink(landingLinks.privacy) ? (
              <a
                href={landingLinks.privacy}
                className="rounded text-brand/70 hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                {footer.privacy}
              </a>
            ) : (
              <span className="text-brand/40" title={footer.toConfigure}>
                {footer.privacy}
              </span>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
}
