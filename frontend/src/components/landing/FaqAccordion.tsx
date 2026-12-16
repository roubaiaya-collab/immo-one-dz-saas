"use client";

import { useId, useState } from "react";

import type { FaqItem } from "./content";
import { LandingIcon } from "./LandingIcon";

type Props = {
  items: FaqItem[];
};

export function FaqAccordion({ items }: Props) {
  const baseId = useId();
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <div className="divide-y divide-brand/12 border-y border-brand/12">
      {items.map((item, index) => {
        const open = openIndex === index;
        const buttonId = `${baseId}-question-${index}`;
        const panelId = `${baseId}-answer-${index}`;

        return (
          <div key={item.question}>
            <h3>
              <button
                id={buttonId}
                type="button"
                aria-expanded={open}
                aria-controls={panelId}
                onClick={() => setOpenIndex(open ? null : index)}
                className="flex w-full items-start justify-between gap-6 py-5 text-start text-base font-semibold leading-snug text-brand transition-colors hover:text-brand-soft focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent sm:py-6 sm:text-[1.05rem]"
              >
                <span>{item.question}</span>
                <span
                  aria-hidden="true"
                  className={`mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full border transition-all duration-300 ${
                    open
                      ? "border-accent bg-accent/10 text-accent-ink"
                      : "border-brand/20 text-brand/70"
                  }`}
                >
                  <LandingIcon
                    name="plus"
                    size={14}
                    className={`transition-transform duration-300 ${open ? "rotate-45" : ""}`}
                  />
                </span>
              </button>
            </h3>
            <div
              id={panelId}
              role="region"
              aria-labelledby={buttonId}
              className={`grid transition-all duration-300 ease-out ${open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}
            >
              <div className="overflow-hidden">
                <p className="pb-6 pe-12 text-sm leading-[1.85] text-muted sm:text-base">
                  {item.answer}
                </p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
