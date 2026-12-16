"use client";

import Image from "next/image";

import { CtaLink } from "./CtaLink";
import { landingAssets } from "./content";
import { DashboardPreview } from "./DashboardPreview";
import { LandingIcon } from "./LandingIcon";
import { useLandingContent } from "./LandingLanguageContext";
import { SectionLabel } from "./SectionLabel";

export function HeroSection() {
  const { hero } = useLandingContent();

  return (
    <section
      id="accueil"
      className="landing-hero-bg relative overflow-hidden pb-14 pt-10 sm:pt-14 lg:pb-24 lg:pt-20"
    >
      <div
        aria-hidden="true"
        className="landing-dots pointer-events-none absolute inset-x-0 top-0 h-72 opacity-40"
      />
      <div
        aria-hidden="true"
        className="motion-drift pointer-events-none absolute -right-16 top-24 h-72 w-72 rounded-full bg-accent/10 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="motion-drift-reverse pointer-events-none absolute -left-24 bottom-0 h-72 w-72 rounded-full bg-brand/[0.04] blur-3xl"
      />

      <div className="mx-auto grid w-full max-w-[84rem] items-center gap-12 px-5 sm:px-8 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] lg:gap-10 lg:px-10">
        <div className="relative z-10 max-w-2xl">
          <SectionLabel className="motion-rise">{hero.eyebrow}</SectionLabel>

          <h1 className="motion-rise motion-delay-1 mt-6 text-[2.2rem] font-semibold leading-[1.08] tracking-[-0.03em] text-brand sm:text-5xl lg:text-[3.5rem]">
            {hero.title}
          </h1>

          <p className="motion-rise motion-delay-2 mt-6 max-w-xl text-base leading-[1.8] text-muted sm:text-lg">
            {hero.description}
          </p>

          <div className="motion-rise motion-delay-3 mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <CtaLink href="#solutions" variant="primary" size="lg" arrow>
              {hero.primaryCta}
            </CtaLink>
            <CtaLink href="#fonctionnalites" variant="outline" size="lg">
              {hero.secondaryCta}
            </CtaLink>
          </div>

          <p className="motion-rise motion-delay-4 mt-7 flex items-center gap-2.5 text-sm text-muted">
            <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full border border-accent/30 bg-accent/10 text-accent-ink">
              <LandingIcon name="check" size={12} />
            </span>
            {hero.trustNote}
          </p>
        </div>

        <div className="relative z-0 mx-auto w-full max-w-[42rem] lg:mx-0 lg:max-w-none">
          <div
            aria-hidden="true"
            className="motion-glow pointer-events-none absolute -inset-4 -z-10 rounded-[2.5rem] bg-accent/10 blur-2xl"
          />
          <div className="group relative">
            <div className="motion-rise motion-delay-2 relative aspect-[4/3.35] overflow-hidden rounded-[1.5rem] border border-white/70 shadow-[0_24px_60px_-20px_rgba(20,43,82,0.28)] sm:rounded-[1.8rem]">
              <Image
                src={landingAssets.villa}
                alt={hero.imageAlt}
                fill
                priority
                sizes="(max-width: 1023px) 100vw, 52vw"
                className="object-cover transition-transform duration-700 group-hover:scale-[1.03]"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-brand/25 via-transparent to-transparent"
              />
            </div>

            <div
              data-testid="hero-preview"
              className="motion-rise motion-delay-4 relative mt-5 sm:absolute sm:-bottom-10 sm:-start-6 sm:mt-0 sm:w-[78%] lg:-bottom-14 lg:-start-10 lg:w-[74%]"
            >
              <div className="motion-float">
                <DashboardPreview content={hero.dashboard} className="relative z-10" />
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2 px-1">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/30 bg-surface/90 px-2.5 py-1 text-[0.62rem] font-bold uppercase tracking-[0.12em] text-accent-ink shadow-sm backdrop-blur">
                  <span
                    aria-hidden="true"
                    className="motion-pulse h-1.5 w-1.5 rounded-full bg-accent"
                  />
                  {hero.demoLabel}
                </span>
                <span className="text-[0.7rem] text-muted">{hero.demoNote}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
