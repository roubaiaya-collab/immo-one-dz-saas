"use client";

import { CtaLink } from "./CtaLink";
import { landingLinks } from "./content";
import { FaqAccordion } from "./FaqAccordion";
import { useLandingContent } from "./LandingLanguageContext";
import { SectionLabel } from "./SectionLabel";

export function FaqSection() {
  const { faq } = useLandingContent();
  const titleLines = faq.title.split("\n");

  return (
    <section id="faq" className="bg-surface-2/60 py-16 sm:py-20 lg:py-28">
      <div className="mx-auto grid w-full max-w-[84rem] gap-10 px-5 sm:px-8 lg:grid-cols-[0.82fr_1.18fr] lg:gap-20 lg:px-10">
        <div className="reveal lg:sticky lg:top-28 lg:self-start">
          <SectionLabel>{faq.label}</SectionLabel>
          <h2 className="mt-5 max-w-md text-3xl font-semibold leading-[1.15] tracking-[-0.03em] text-brand sm:text-4xl lg:text-[2.9rem]">
            {titleLines.map((line, index) => (
              <span key={index} className="block">
                {line}
              </span>
            ))}
          </h2>
          <p className="mt-5 max-w-md text-base leading-[1.85] text-muted sm:text-lg">
            {faq.description}
          </p>
          <div className="mt-8">
            <CtaLink
              href={landingLinks.contact}
              variant="primary"
              size="md"
              arrow
            >
              {faq.cta}
            </CtaLink>
          </div>
        </div>

        <div className="reveal reveal-late">
          <FaqAccordion items={faq.items} />
        </div>
      </div>
    </section>
  );
}
