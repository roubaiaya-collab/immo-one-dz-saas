"use client";

import Link from "next/link";
import type { ReactNode } from "react";

import { cn } from "./cn";
import { isConfiguredLink } from "./content";
import { LandingIcon } from "./LandingIcon";
import { useLandingContent } from "./LandingLanguageContext";

export type CtaVariant = "primary" | "light" | "outline" | "ghost";
export type CtaSize = "sm" | "md" | "lg";

const BASE =
  "group/cta cta-shine inline-flex min-h-11 items-center justify-center gap-2 rounded-full font-semibold transition-all duration-300 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

const VARIANTS: Record<CtaVariant, string> = {
  primary:
    "bg-gradient-to-r from-brand to-brand-soft text-white shadow-lg shadow-brand/20 hover:shadow-xl hover:shadow-brand/30",
  light:
    "bg-surface text-brand shadow-lg shadow-brand-ink/10 hover:bg-white hover:shadow-xl",
  outline:
    "border border-brand/20 bg-white/70 text-brand hover:border-brand/40 hover:bg-white hover:shadow-lg hover:shadow-brand/10",
  ghost: "text-brand hover:bg-brand/5",
};

const SIZES: Record<CtaSize, string> = {
  sm: "px-4 py-2 text-xs",
  md: "px-5 py-3 text-sm",
  lg: "px-6 py-3.5 text-sm sm:text-base",
};

type Props = {
  href: string | null | undefined;
  children: ReactNode;
  variant?: CtaVariant;
  size?: CtaSize;
  className?: string;
  arrow?: boolean;
  /** Libellé affiché quand la destination n'est pas encore configurée. */
  unconfiguredLabel?: string;
};

export function CtaLink({
  href,
  children,
  variant = "primary",
  size = "md",
  className,
  arrow = false,
  unconfiguredLabel,
}: Props) {
  const { footer } = useLandingContent();
  const classes = cn(BASE, VARIANTS[variant], SIZES[size], className);
  const unconfiguredText = unconfiguredLabel ?? footer.toConfigure;

  if (!isConfiguredLink(href)) {
    return (
      <span
        className={cn(classes, "cursor-not-allowed opacity-60")}
        aria-disabled="true"
        title={unconfiguredText}
        data-unconfigured="true"
      >
        {children}
        {arrow ? (
          <LandingIcon name="arrow-up-right" size={17} className="rtl-flip" />
        ) : null}
      </span>
    );
  }

  const content = (
    <>
      {children}
      {arrow ? (
        <span className="inline-flex transition-transform duration-300 group-hover/cta:-translate-y-0.5 group-hover/cta:translate-x-0.5">
          <LandingIcon name="arrow-up-right" size={17} className="rtl-flip" />
        </span>
      ) : null}
    </>
  );

  if (href.startsWith("#")) {
    return (
      <a href={href} className={classes}>
        {content}
      </a>
    );
  }

  if (
    href.startsWith("http") ||
    href.startsWith("mailto:") ||
    href.startsWith("tel:")
  ) {
    return (
      <a
        href={href}
        className={classes}
        target={href.startsWith("http") ? "_blank" : undefined}
        rel={href.startsWith("http") ? "noreferrer" : undefined}
      >
        {content}
      </a>
    );
  }

  return (
    <Link href={href} className={classes}>
      {content}
    </Link>
  );
}
