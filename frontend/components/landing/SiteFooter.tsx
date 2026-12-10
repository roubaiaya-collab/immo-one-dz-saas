import Image from 'next/image';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { isConfiguredLink, landingAssets, landingLinks } from '@/lib/landing/config';
import { LanguageIndicator } from './LanguageIndicator';

export async function SiteFooter() {
  const t = await getTranslations('landing.footer');

  const discoverLinks = [
    { label: t('platformLinks.home'), href: '#accueil' },
    { label: t('platformLinks.features'), href: '#fonctionnalites' },
    { label: t('platformLinks.solutions'), href: '#solutions' },
    { label: t('platformLinks.pricing'), href: '#tarifs' },
  ];

  const aboutLinks = [
    { label: t('companyLinks.about'), href: '#solutions' },
    { label: t('companyLinks.contact'), href: '#contact' },
    { label: t('companyLinks.faq'), href: '#faq' },
  ];

  const companyLinks = [
    { label: t('accountLinks.login'), href: landingLinks.login },
    { label: t('accountLinks.register'), href: landingLinks.register },
    { label: t('accountLinks.terms'), href: landingLinks.legal },
  ];

  const linkClass =
    'rounded text-sm text-brand/75 transition-colors hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';

  const renderLink = (link: { label: string; href: string | null }) => {
    if (!isConfiguredLink(link.href)) {
      return (
        <span className="text-sm text-brand/40" aria-disabled="true" title={t('toConfigure')}>
          {link.label}
        </span>
      );
    }
    if (link.href.startsWith('#')) {
      return (
        <a href={link.href} className={linkClass}>
          {link.label}
        </a>
      );
    }
    return (
      <Link href={link.href} className={linkClass}>
        {link.label}
      </Link>
    );
  };

  return (
    <footer className="relative mt-16 overflow-hidden border-t border-brand/10 bg-surface sm:mt-20">
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-accent/40 to-transparent" />
      <div className="mx-auto w-full max-w-[84rem] px-5 py-12 sm:px-8 sm:py-14 lg:px-10">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.3fr_0.7fr_0.7fr_0.8fr]">
          <div>
            <Link href="/" aria-label="IMMO ONE DZ" className="inline-flex rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent">
              <Image src={landingAssets.logo} alt="IMMO ONE DZ" width={240} height={135} className="h-12 w-auto object-contain" />
            </Link>
            <p className="mt-5 max-w-xs text-sm leading-[1.8] text-muted">{t('tagline')}</p>
            <div className="mt-5">
              <LanguageIndicator variant="footer" />
            </div>
          </div>

          <nav aria-label={t('platformTitle')}>
            <h2 className="text-[0.7rem] font-bold uppercase tracking-[0.18em] text-accent-ink">{t('platformTitle')}</h2>
            <ul className="mt-5 space-y-3">
              {discoverLinks.map((link) => (
                <li key={link.label}>{renderLink(link)}</li>
              ))}
            </ul>
          </nav>

          <nav aria-label={t('companyTitle')}>
            <h2 className="text-[0.7rem] font-bold uppercase tracking-[0.18em] text-accent-ink">{t('companyTitle')}</h2>
            <ul className="mt-5 space-y-3">
              {aboutLinks.map((link) => (
                <li key={link.label}>{renderLink(link)}</li>
              ))}
            </ul>
          </nav>

          <nav aria-label={t('accountTitle')}>
            <h2 className="text-[0.7rem] font-bold uppercase tracking-[0.18em] text-accent-ink">{t('accountTitle')}</h2>
            <ul className="mt-5 space-y-3">
              {companyLinks.map((link) => (
                <li key={link.label}>{renderLink(link)}</li>
              ))}
            </ul>
          </nav>
        </div>

        <div className="mt-12 flex flex-col gap-4 border-t border-brand/10 pt-6 text-xs text-muted sm:flex-row sm:items-center sm:justify-between">
          <p>{t('copyright')}</p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <span>{t('country')}</span>
            {isConfiguredLink(landingLinks.legal) ? (
              <a href={landingLinks.legal} className="rounded text-brand/70 hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
                {t('legal')}
              </a>
            ) : (
              <span className="text-brand/40" title={t('toConfigure')}>{t('legal')}</span>
            )}
            {isConfiguredLink(landingLinks.privacy) ? (
              <a href={landingLinks.privacy} className="rounded text-brand/70 hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
                {t('privacy')}
              </a>
            ) : (
              <span className="text-brand/40" title={t('toConfigure')}>{t('privacy')}</span>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
}
