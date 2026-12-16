"use client";

import { cn } from "./cn";
import { CtaLink } from "./CtaLink";
import { landingLinks } from "./content";
import { LandingIcon } from "./LandingIcon";
import { useLandingContent } from "./LandingLanguageContext";
import { SectionLabel } from "./SectionLabel";

export function PricingSection() {
  const { pricing } = useLandingContent();
  const ctaHrefs = [
    landingLinks.contact,
    landingLinks.contact,
    landingLinks.contact,
  ];

  return (
    <section
      id="tarifs"
      className="relative overflow-hidden bg-surface py-16 sm:py-20 lg:py-28"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="motion-drift absolute -left-24 top-1/3 h-72 w-72 rounded-full bg-accent/[0.06] blur-3xl" />
      </div>

      <div className="relative mx-auto w-full max-w-[84rem] px-5 sm:px-8 lg:px-10">
        <div className="reveal mx-auto max-w-3xl text-center">
          <SectionLabel className="justify-center">
            {pricing.label}
          </SectionLabel>
          <h2 className="mt-5 text-3xl font-semibold leading-[1.15] tracking-[-0.03em] text-brand sm:text-4xl lg:text-[2.9rem]">
            {pricing.title}
          </h2>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-muted sm:text-lg">
            {pricing.intro}
          </p>
        </div>

        <ul className="mt-12 grid gap-5 lg:grid-cols-3 lg:items-stretch">
          {pricing.plans.map((plan, index) => {
            const highlighted = index === 1;
            return (
              <li
                key={plan.name}
                className={cn(
                  "reveal group flex h-full flex-col rounded-2xl border p-7 transition-all duration-300 hover:-translate-y-1 sm:p-8",
                  highlighted
                    ? "landing-band-bg border-brand-ink/20 text-white shadow-[0_28px_60px_-24px_rgba(20,43,82,0.45)] lg:-my-3 lg:py-10"
                    : "border-line bg-surface-card/80 text-brand hover:border-accent/30 hover:bg-white hover:shadow-[0_18px_40px_-24px_rgba(20,43,82,0.2)]",
                )}
              >
                <p
                  className={cn(
                    "text-[0.72rem] font-bold uppercase tracking-[0.18em]",
                    highlighted ? "text-accent-light" : "text-accent-ink",
                  )}
                >
                  {plan.name}
                </p>
                <p
                  className={cn(
                    "mt-5 text-[2rem] font-semibold tracking-[-0.03em]",
                    highlighted ? "text-white" : "text-brand",
                  )}
                >
                  {plan.price}
                </p>
                <p
                  className={cn(
                    "mt-3 text-sm leading-relaxed",
                    highlighted ? "text-white/72" : "text-muted",
                  )}
                >
                  {plan.tagline}
                </p>

                <div
                  className={cn(
                    "my-6 h-px w-full",
                    highlighted ? "bg-white/15" : "bg-line",
                  )}
                />

                <ul className="flex-1 space-y-3.5">
                  {plan.features.map((feature) => (
                    <li
                      key={feature}
                      className={cn(
                        "flex items-start gap-3 text-sm leading-relaxed",
                        highlighted ? "text-white/88" : "text-brand/80",
                      )}
                    >
                      <span
                        className={cn(
                          "mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full",
                          highlighted
                            ? "bg-accent text-brand"
                            : "bg-accent-soft text-accent-ink",
                        )}
                      >
                        <LandingIcon name="check" size={12} />
                      </span>
                      {feature}
                    </li>
                  ))}
                </ul>

                <div className="mt-8">
                  <CtaLink
                    href={ctaHrefs[index] ?? landingLinks.contact}
                    variant={highlighted ? "light" : "outline"}
                    size="md"
                    className="w-full"
                  >
                    {plan.cta}
                  </CtaLink>
                </div>
              </li>
            );
          })}
        </ul>

        <p className="reveal mx-auto mt-8 max-w-3xl text-center text-sm leading-relaxed text-muted">
          {pricing.note}
        </p>
      </div>
    </section>
  );
}
