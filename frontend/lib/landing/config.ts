/**
 * Landing-page links and assets.
 *
 * Destinations that do not exist yet are intentionally declared as `null`.
 * The UI renders them as disabled controls with a visible "À configurer"
 * tooltip instead of pretending the action succeeded.
 *
 * TODO before production:
 * - contact: provide the contact page, mailto: address or external form URL.
 * - legal: provide the legal notice page.
 * - privacy: provide the privacy policy page.
 */
export const landingLinks = {
  login: '/login',
  /** Agency registration request: submitted as pending and validated by the super admin. */
  register: '/register',
  /**
   * The landing page has no contact form by design. Until the real contact
   * destination is supplied, the contact CTAs scroll to the final CTA block
   * (`#contact`), which is a real destination on this page.
   */
  contact: '#contact',
  legal: null,
  privacy: null,
} as const;

export const landingAssets = {
  logo: '/logo-transparent.png',
  villa: '/real-estate.jpg',
} as const;

export function isConfiguredLink(href: string | null | undefined): href is string {
  return typeof href === 'string' && href.length > 0;
}
