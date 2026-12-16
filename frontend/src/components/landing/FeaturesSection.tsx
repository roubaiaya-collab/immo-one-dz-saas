"use client";

import { LandingIcon, type LandingIconName } from "./LandingIcon";
import { useLandingContent } from "./LandingLanguageContext";
import { SectionLabel } from "./SectionLabel";

const ICONS: Record<string, LandingIconName> = {
  building: "building",
  users: "users",
  calendar: "calendar",
  transactions: "transactions",
  folder: "folder",
  chart: "chart",
  team: "team",
};

export function FeaturesSection() {
  const { features } = useLandingContent();
  const titleLines = features.title.split("\n");

  return (
    <section
      id="fonctionnalites"
      className="relative overflow-hidden bg-surface py-16 sm:py-20 lg:py-28"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="motion-drift absolute -left-24 top-24 h-72 w-72 rounded-full bg-accent/[0.06] blur-3xl" />
      </div>

      <div className="relative mx-auto w-full max-w-[84rem] px-5 sm:px-8 lg:px-10">
        <div className="reveal mx-auto max-w-3xl text-center">
          <SectionLabel className="justify-center">
            {features.label}
          </SectionLabel>
          <h2 className="mt-5 text-3xl font-semibold leading-[1.15] tracking-[-0.03em] text-brand sm:text-4xl lg:text-[2.9rem]">
            {titleLines.map((line, index) => (
              <span key={index} className="block">
                {line}
              </span>
            ))}
          </h2>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-muted sm:text-lg">
            {features.intro}
          </p>
        </div>

        <ul className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {features.items.map((item, index) => (
            <li
              key={item.title}
              className={`reveal ${index % 3 === 1 ? "motion-delay-1" : index % 3 === 2 ? "motion-delay-2" : ""} group relative flex h-full flex-col rounded-2xl border border-line bg-surface-card/80 p-7 transition-all duration-300 hover:-translate-y-1 hover:border-accent/35 hover:bg-white hover:shadow-[0_18px_40px_-24px_rgba(20,43,82,0.25)]`}
            >
              <div className="flex items-start justify-between gap-4">
                <span className="grid h-12 w-12 place-items-center rounded-xl bg-accent-soft/70 text-accent-ink transition-all duration-300 group-hover:-translate-y-0.5 group-hover:bg-accent group-hover:text-brand">
                  <LandingIcon name={ICONS[item.icon] ?? "building"} size={22} />
                </span>
                <span className="text-[0.72rem] font-semibold tracking-[0.12em] text-accent/80">
                  0{index + 1}
                </span>
              </div>
              <h3 className="mt-6 text-[1.15rem] font-semibold leading-snug text-brand">
                {item.title}
              </h3>
              <p className="mt-3 text-sm leading-[1.75] text-muted">
                {item.description}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
