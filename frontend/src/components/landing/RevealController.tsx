"use client";

import { useEffect } from "react";

/**
 * Amélioration progressive des animations de révélation.
 *
 * Chromium gère déjà `animation-timeline: view()`. Les autres navigateurs
 * affichent simplement le contenu. Ce contrôleur ajoute un repli via
 * IntersectionObserver, sans jamais masquer le contenu avant hydratation ni
 * contredire `prefers-reduced-motion`.
 */
export function RevealController() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (
      typeof CSS !== "undefined" &&
      CSS.supports?.("animation-timeline: view()")
    ) {
      return;
    }

    const nodes = Array.from(document.querySelectorAll<HTMLElement>(".reveal"));
    if (nodes.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add("is-revealed");
          observer.unobserve(entry.target);
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -8% 0px" },
    );

    for (const node of nodes) {
      node.classList.add("reveal-js");
      observer.observe(node);
    }

    return () => observer.disconnect();
  }, []);

  return null;
}
