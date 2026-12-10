import { getRequestConfig } from 'next-intl/server';
import { hasLocale } from 'next-intl';
import { routing } from './routing';
import enMessages from '../messages/en.json';
import enLanding from '../messages/landing/en.json';

function deepMerge(base: Record<string, unknown>, overrides: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = { ...base };
  for (const [key, value] of Object.entries(overrides)) {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      const existing = result[key];
      result[key] = deepMerge(
        existing && typeof existing === 'object' ? existing as Record<string, unknown> : {},
        value as Record<string, unknown>,
      );
    } else {
      result[key] = value;
    }
  }
  return result;
}

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = hasLocale(routing.locales, requested) ? requested : routing.defaultLocale;

  // English is the reference locale and the base for every page. Locale-specific
  // copy is merged on top so a partially translated page never shows raw keys.
  const fallback = deepMerge(enMessages as Record<string, unknown>, {
    landing: enLanding,
  });

  if (locale === routing.defaultLocale) {
    return { locale, messages: fallback };
  }

  const [messages, landing] = await Promise.all([
    import(`../messages/${locale}.json`),
    import(`../messages/landing/${locale}.json`),
  ]);

  return {
    locale,
    messages: deepMerge(
      deepMerge(fallback, messages.default as Record<string, unknown>),
      { landing: landing.default as Record<string, unknown> },
    ),
  };
});
