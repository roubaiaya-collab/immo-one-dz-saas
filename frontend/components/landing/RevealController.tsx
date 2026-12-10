'use client';

import { useEffect } from 'react';
import { usePathname } from '@/i18n/navigation';

/**
 * Progressive enhancement for the landing page reveal animations.
 *
 * Chromium supports CSS scroll-driven animations (`animation-timeline: view()`),
 * which already animate `.reveal` elements. Other browsers would simply show
 * them statically. This controller adds a small IntersectionObserver-based
 * fallback there, and stays completely out of the way when native support is
 * available or when the visitor prefers reduced motion.
 *
 * No element is hidden before hydration, so content remains readable when
 * JavaScript is disabled.
 */
export function RevealController() {
  const pathname = usePathname();

  useEffect(() => {
    if (typeof window === 'undefined' || typeof IntersectionObserver === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (typeof CSS !== 'undefined' && CSS.supports?.('animation-timeline: view()')) return;

    const nodes = Array.from(document.querySelectorAll<HTMLElement>('.reveal'));
    if (nodes.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add('is-revealed');
          observer.unobserve(entry.target);
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -8% 0px' },
    );

    for (const node of nodes) {
      node.classList.add('reveal-js');
      observer.observe(node);
    }

    return () => observer.disconnect();
  }, [pathname]);

  return null;
}
