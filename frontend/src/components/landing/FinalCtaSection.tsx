"use client";

import { CtaLink } from "./CtaLink";
import { landingLinks } from "./content";
import { useLandingContent } from "./LandingLanguageContext";
import { SectionLabel } from "./SectionLabel";

export function FinalCtaSection() {
  const { cta } = useLandingContent();
  const titleLines = cta.title.split("\n");

  return (
    <section id="contact" className="pt-4 sm:pt-6 lg:pt-8">
      <div className="mx-auto w-full max-w-[84rem] px-5 sm:px-8 lg:px-10">
        <div className="landing-cta-bg relative overflow-hidden rounded-[1.5rem] px-6 py-14 text-center text-white shadow-[0_24px_60px_-24px_rgba(20,43,82,0.45)] ring-1 ring-white/10 sm:rounded-[2rem] sm:px-10 sm:py-16 lg:py-20">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-20 -top-20 h-64 w-64 rounded-full border border-accent-light/15"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 -right-16 h-72 w-72 rounded-full bg-accent/15 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-accent-light/50 to-transparent"
          />

          <div className="reveal relative mx-auto max-w-3xl">
            <SectionLabel tone="dark" className="justify-center">
              {cta.label}
            </SectionLabel>
            <h2 className="mt-6 text-3xl font-semibold leading-[1.12] tracking-[-0.03em] text-white sm:text-4xl lg:text-[3rem]">
              {titleLines.map((line, index) => (
                <span key={index} className="block">
                  {line}
                </span>
              ))}
            </h2>
            <p className="mx-auto mt-5 max-w-xl text-base leading-[1.85] text-white/72 sm:text-lg">
              {cta.description}
            </p>
            <div className="mt-9 flex justify-center">
              <CtaLink
                href={landingLinks.login}
                variant="light"
                size="lg"
                arrow
              >
                {cta.button}
              </CtaLink>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
