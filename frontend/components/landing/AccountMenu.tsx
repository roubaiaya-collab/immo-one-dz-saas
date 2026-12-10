'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Link, useRouter } from '@/i18n/navigation';
import { clearSession, getSession, homeFor, onSessionChanged, type SessionUser } from '@/lib/auth/session';
import { landingLinks } from '@/lib/landing/config';
import { cn, initials } from '@/lib/utils';
import { CtaLink } from './CtaLink';
import { LandingIcon } from './LandingIcon';

type Props = {
  variant?: 'desktop' | 'mobile';
};

/**
 * The landing header is public, but it still reflects an existing session.
 * The session lives in sessionStorage, so it can only be read after mount.
 */
export function AccountMenu({ variant = 'desktop' }: Props) {
  const t = useTranslations('landing.account');
  const headerT = useTranslations('landing.header');
  const router = useRouter();
  const menuId = useId();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [user, setUser] = useState<SessionUser | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUser(getSession()?.user ?? null);
    return onSessionChanged(() => setUser(getSession()?.user ?? null));
  }, []);

  useEffect(() => {
    if (!open) return;

    function onPointerDown(event: MouseEvent) {
      if (!wrapperRef.current?.contains(event.target as Node)) setOpen(false);
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }

    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  function logout() {
    clearSession();
    setOpen(false);
    setUser(null);
    router.replace('/');
    router.refresh();
  }

  if (!user) {
    if (variant === 'mobile') {
      return (
        <div className="grid gap-2">
          <CtaLink href={landingLinks.login} variant="outline" size="md" className="w-full">
            {headerT('login')}
          </CtaLink>
          <CtaLink href={landingLinks.register} variant="primary" size="md" className="w-full">
            {headerT('createSpace')}
          </CtaLink>
        </div>
      );
    }

    return (
      <div className="hidden items-center gap-2 md:flex">
        <Link
          href={landingLinks.login}
          className="inline-flex min-h-10 items-center rounded-full px-3 text-sm font-medium text-brand/80 transition-colors hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          {headerT('login')}
        </Link>
      </div>
    );
  }

  const workspaceHref = homeFor(user.role);

  if (variant === 'mobile') {
    return (
      <div className="rounded-2xl border border-brand/10 bg-white/70 p-3">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand text-sm font-bold text-white">
            {initials(user.name)}
          </span>
          <div className="min-w-0">
            <p className="text-[0.68rem] font-semibold uppercase tracking-[0.14em] text-accent-ink">{t('signedInAs')}</p>
            <p className="truncate text-sm font-semibold text-brand">{user.name}</p>
            <p className="truncate text-xs text-muted">{user.agency_name ?? user.email}</p>
          </div>
        </div>
        <div className="mt-3 grid gap-1.5">
          <Link
            href={workspaceHref}
            className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-brand hover:bg-surface-2"
            onClick={() => setOpen(false)}
          >
            <LandingIcon name="dashboard" size={17} />
            {t('workspace')}
          </Link>
          <button
            type="button"
            onClick={logout}
            className="flex items-center gap-2 rounded-xl px-3 py-2 text-start text-sm font-medium text-brand hover:bg-surface-2"
          >
            <LandingIcon name="logout" size={17} />
            {t('logout')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div ref={wrapperRef} className="relative hidden md:block">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((value) => !value)}
        className="flex min-h-11 items-center gap-2 rounded-full border border-brand/15 bg-white/60 py-1.5 pe-3 ps-1.5 text-sm font-semibold text-brand transition-colors hover:border-brand/30 hover:bg-white"
      >
        <span className="grid h-8 w-8 place-items-center rounded-full bg-brand text-xs font-bold text-white">
          {initials(user.name)}
        </span>
        <span className="max-w-[9rem] truncate">{user.name}</span>
        <LandingIcon
          name="chevron-down"
          size={15}
          className={cn('text-brand/60 transition-transform', open && 'rotate-180')}
        />
        <span className="sr-only">{t('menuLabel')}</span>
      </button>

      {open ? (
        <div
          id={menuId}
          aria-label={t('menuLabel')}
          className="motion-panel absolute end-0 top-[calc(100%+0.5rem)] z-50 w-64 overflow-hidden rounded-2xl border border-line bg-white p-1.5 shadow-xl shadow-brand/10"
        >
          <div className="border-b border-line px-3 py-2.5">
            <p className="text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-accent-ink">{t('signedInAs')}</p>
            <p className="mt-0.5 truncate text-sm font-semibold text-brand">{user.name}</p>
            <p className="truncate text-xs text-muted">{user.email}</p>
          </div>
          <Link
            href={workspaceHref}
            onClick={() => setOpen(false)}
            className="mt-1 flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-brand hover:bg-surface-2"
          >
            <LandingIcon name="dashboard" size={17} />
            {t('workspace')}
          </Link>
          <button
            type="button"
            onClick={logout}
            className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-start text-sm font-medium text-brand hover:bg-surface-2"
          >
            <LandingIcon name="logout" size={17} />
            {t('logout')}
          </button>
        </div>
      ) : null}
    </div>
  );
}
