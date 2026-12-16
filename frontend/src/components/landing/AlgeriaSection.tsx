"use client";

import Image from "next/image";

import { CtaLink } from "./CtaLink";
import { landingAssets } from "./content";
import { LandingIcon } from "./LandingIcon";
import { useLandingContent } from "./LandingLanguageContext";
import { SectionLabel } from "./SectionLabel";

export function AlgeriaSection() {
  const { showcase } = useLandingContent();
  const titleLines = showcase.title.split("\n");

  return (
    <section
      id="solutions"
      className="landing-band-bg relative overflow-hidden py-16 text-white sm:py-20 lg:py-28"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-accent-light/30 to-transparent"
      />
      <div
        aria-hidden="true"
        className="motion-drift pointer-events-none absolute -left-20 bottom-10 h-64 w-64 rounded-full bg-accent/10 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="motion-drift-reverse pointer-events-none absolute right-10 top-0 h-52 w-52 rounded-full bg-accent-light/10 blur-3xl"
      />

      <div className="relative mx-auto grid w-full max-w-[84rem] items-center gap-10 px-5 sm:px-8 lg:grid-cols-[0.95fr_1.05fr] lg:gap-16 lg:px-10">
        <div className="reveal relative">
          <div className="group relative aspect-[4/4.8] overflow-hidden rounded-[1.5rem] border border-white/10 sm:rounded-[1.8rem]">
            <Image
              src={landingAssets.villa}
              alt={showcase.imageAlt}
              fill
              sizes="(max-width: 1023px) 100vw, 46vw"
              className="object-cover object-center transition-transform duration-700 group-hover:scale-[1.03]"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-brand-ink/60 via-brand-ink/10 to-transparent"
            />
          </div>

          <div className="absolute inset-x-4 bottom-4 rounded-2xl border border-white/70 bg-surface/96 p-4 text-brand shadow-xl shadow-brand-ink/20 backdrop-blur-sm sm:inset-x-auto sm:bottom-6 sm:start-6 sm:max-w-[19rem] sm:p-5">
            <span
              aria-hidden="true"
              className="mb-3 block h-px w-10 bg-gradient-to-r from-accent to-accent-light"
            />
            <p className="text-sm font-semibold leading-snug sm:text-base">
              {showcase.overlayTitle}
            </p>
            <p className="mt-1 text-sm leading-snug text-brand/70">
              {showcase.overlayNote}
            </p>
          </div>
        </div>

        <div className="reveal reveal-late">
          <SectionLabel tone="dark">{showcase.label}</SectionLabel>
          <h2 className="mt-5 max-w-xl text-3xl font-semibold leading-[1.15] tracking-[-0.03em] text-white sm:text-4xl lg:text-[2.9rem]">
            {titleLines.map((line, index) => (
              <span key={index} className="block">
                {line}
              </span>
            ))}
          </h2>
          <p className="mt-5 max-w-xl text-base leading-[1.85] text-white/72 sm:text-lg">
            {showcase.description}
          </p>

          <ul className="mt-8 space-y-4">
            {showcase.points.map((point) => (
              <li
                key={point}
                className="flex items-start gap-3 text-sm font-medium text-white/92 sm:text-base"
              >
                <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full border border-accent-light/35 bg-white/5 text-accent-light">
                  <LandingIcon name="check" size={13} />
                </span>
                {point}
              </li>
            ))}
          </ul>

          <div className="mt-9">
            <CtaLink href="#tarifs" variant="light" size="lg" arrow>
              {showcase.cta}
            </CtaLink>
          </div>
        </div>
      </div>
    </section>
  );
}
