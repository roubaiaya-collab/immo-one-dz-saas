'use client';

import Image from 'next/image';
import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Link, usePathname } from '@/i18n/navigation';
import { landingAssets, landingLinks } from '@/lib/landing/config';
import { cn } from '@/lib/utils';
import { AccountMenu } from './AccountMenu';
import { LanguageIndicator } from './LanguageIndicator';
import { MobileMenu, type NavItem } from './MobileMenu';
import { CtaLink } from './CtaLink';

const SECTION_IDS = ['accueil', 'fonctionnalites', 'solutions', 'tarifs', 'contact', 'faq'];

export function SiteHeader() {
  const t = useTranslations('landing.header');
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [active, setActive] = useState('accueil');

  const navItems: NavItem[] = [
    { label: t('nav.home'), href: '#accueil' },
    { label: t('nav.features'), href: '#fonctionnalites' },
    { label: t('nav.solutions'), href: '#solutions' },
    { label: t('nav.pricing'), href: '#tarifs' },
    { label: t('nav.contact'), href: '#contact' },
    { label: t('nav.faq'), href: '#faq' },
  ];

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (pathname !== '/') return;
    const sections = SECTION_IDS.map((id) => document.getElementById(id)).filter(Boolean) as HTMLElement[];
    if (sections.length === 0) return;
    const obs = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(entry.target.id);
        }
      },
      { rootMargin: '-25% 0px -55% 0px', threshold: 0 },
    );
    sections.forEach((s) => obs.observe(s));
    return () => obs.disconnect();
  }, [pathname]);

  return (
    <header
      data-testid="site-header"
      className={cn(
        'sticky top-0 z-40 border-b bg-surface/92 backdrop-blur-md transition-all duration-300',
        scrolled ? 'border-brand/10 shadow-sm shadow-brand/[0.04]' : 'border-brand/[0.06]',
      )}
    >
      <div aria-hidden="true" className="h-[2px] w-full bg-gradient-to-r from-transparent via-brand/25 to-transparent" />
      <div
        className={cn(
          'mx-auto flex w-full max-w-[84rem] items-center justify-between gap-4 px-5 transition-all duration-300 sm:px-8 lg:px-10',
          scrolled ? 'min-h-16 py-2' : 'min-h-20 py-3',
        )}
      >
        <Link
          href="/"
          aria-label={t('brandHome')}
          className="shrink-0 rounded-lg transition-transform duration-300 hover:scale-[1.02] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
        >
          <Image
            src={landingAssets.logo}
            alt="IMMO ONE DZ"
            width={240}
            height={135}
            priority
            className={cn('w-auto object-contain transition-all duration-300', scrolled ? 'h-10 sm:h-12' : 'h-11 sm:h-14')}
          />
        </Link>

        <nav aria-label={t('navLabel')} className="hidden items-center gap-6 xl:flex">
          {navItems.map((item) => {
            const id = item.href.replace('#', '');
            const isActive = active === id;
            return (
              <a
                key={item.href}
                href={item.href}
                className={cn(
                  'relative rounded-md py-2 text-[0.92rem] font-medium transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
                  isActive ? 'text-brand' : 'text-brand/75 hover:text-brand',
                )}
              >
                {item.label}
                <span
                  aria-hidden="true"
                  className={cn(
                    'absolute inset-x-0 -bottom-0.5 h-[2px] rounded-full bg-accent transition-transform duration-300',
                    isActive ? 'scale-x-100' : 'scale-x-0',
                  )}
                />
              </a>
            );
          })}
        </nav>

        <div className="hidden items-center gap-2 xl:gap-3 lg:flex">
          <LanguageIndicator />
          <AccountMenu />
          <CtaLink href={landingLinks.register} variant="primary" size="sm" className="whitespace-nowrap">
            {t('createSpace')}
          </CtaLink>
        </div>

        <div className="flex items-center gap-2 lg:hidden">
          <MobileMenu navItems={navItems} />
        </div>
      </div>
      <span aria-hidden="true" className="scroll-progress" />
    </header>
  );
}
