import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { AlgeriaSection } from "@/components/landing/AlgeriaSection";
import { BenefitsSection } from "@/components/landing/BenefitsSection";
import {
  LANDING_LANGUAGE_COOKIE,
  getLandingContent,
  resolveLandingLanguage,
} from "@/components/landing/content";
import { FaqSection } from "@/components/landing/FaqSection";
import { FeaturesSection } from "@/components/landing/FeaturesSection";
import { FinalCtaSection } from "@/components/landing/FinalCtaSection";
import { HeroSection } from "@/components/landing/HeroSection";
import { HowItWorksSection } from "@/components/landing/HowItWorksSection";
import { LandingLanguageProvider } from "@/components/landing/LandingLanguageContext";
import { PricingSection } from "@/components/landing/PricingSection";
import { RevealController } from "@/components/landing/RevealController";
import { SiteFooter } from "@/components/landing/SiteFooter";
import { SiteHeader } from "@/components/landing/SiteHeader";
import { homeForRole } from "@/lib/auth/roles";
import { getSession } from "@/lib/auth/session.server";

import "@/components/landing/landing.css";

async function readInitialLanguage() {
  const store = await cookies();
  return resolveLandingLanguage(
    store.get(LANDING_LANGUAGE_COOKIE)?.value,
  );
}

export async function generateMetadata(): Promise<Metadata> {
  const language = await readInitialLanguage();
  const content = getLandingContent(language);

  return {
    title: { absolute: `IMMO ONE DZ — ${content.meta.title}` },
    description: content.meta.description,
    openGraph: {
      title: `IMMO ONE DZ — ${content.meta.title}`,
      description: content.meta.description,
      type: "website",
    },
  };
}

/**
 * Page d'accueil publique.
 *
 * Le middleware laisse volontairement passer les visiteurs non connectés ;
 * les utilisateurs connectés sont renvoyés vers leur espace. La langue est
 * lue depuis un cookie côté serveur, puis transmise au fournisseur client :
 * le rendu initial et l'hydratation utilisent ainsi la même langue.
 */
export default async function Home() {
  const session = await getSession();
  if (session) {
    redirect(homeForRole(session.user.role));
  }

  const initialLanguage = await readInitialLanguage();

  return (
    <LandingLanguageProvider initialLanguage={initialLanguage}>
      <RevealController />

      <SiteHeader />

      <main id="main-content">
        <HeroSection />
        <BenefitsSection />
        <FeaturesSection />
        <AlgeriaSection />
        <HowItWorksSection />
        <PricingSection />
        <FaqSection />
        <FinalCtaSection />
      </main>

      <SiteFooter />
    </LandingLanguageProvider>
  );
}
