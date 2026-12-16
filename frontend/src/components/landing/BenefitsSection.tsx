"use client";

import type { BenefitItem } from "./content";
import { LandingIcon, type LandingIconName } from "./LandingIcon";
import { useLandingContent } from "./LandingLanguageContext";

const ICONS: Record<string, LandingIconName> = {
  portfolio: "portfolio",
  team: "team",
  workspace: "workspace",
};

export function BenefitsSection() {
  const items = useLandingContent().benefits.items;

  return (
    <section
      aria-label={items.map((item) => item.title).join(" ")}
      className="landing-band-bg relative overflow-hidden text-white"
    >
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-accent-light/40 to-transparent"
      />
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-accent-light/25 to-transparent"
      />
      <div className="relative mx-auto w-full max-w-[84rem] px-5 sm:px-8 lg:px-10">
        <ul className="grid divide-y divide-white/12 py-1 md:grid-cols-3 md:divide-x md:divide-y-0">
          {items.map((item: BenefitItem, index) => (
            <li
              key={item.title}
              className={`group flex items-start gap-4 py-7 md:px-8 md:py-9 ${index === 0 ? "md:ps-0" : ""} ${index === items.length - 1 ? "md:pe-0" : ""}`}
            >
              <span className="mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-full border border-accent-light/35 bg-white/[0.04] text-accent-light transition-all duration-300 group-hover:border-accent-light/60 group-hover:bg-accent/15">
                <LandingIcon
                  name={ICONS[item.icon] ?? "portfolio"}
                  size={18}
                />
              </span>
              <div>
                <h2 className="text-[1rem] font-semibold leading-snug text-white sm:text-[1.05rem]">
                  {item.title}
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-white/68">
                  {item.description}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
