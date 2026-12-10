'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Link, usePathname, useRouter } from '@/i18n/navigation';
import { getAdminNotifications, listAllAgencies } from '@/lib/api/admin';
import type { AdminNotification, Agency } from '@/lib/api/types';
import {
  clearSession,
  getSession,
  onSessionChanged,
  type SessionUser,
} from '@/lib/auth/session';
import { cn, initials } from '@/lib/utils';
import { AdminIcon } from './AdminIcon';

type NavKey = 'dashboard' | 'overview' | 'agencies' | 'subscriptions' | 'statistics' | 'settings';

const NAV: Array<{ href: string; key: NavKey; icon: Parameters<typeof AdminIcon>[0]['name'] }> = [
  { href: '/admin', key: 'dashboard', icon: 'dashboard' },
  { href: '/admin/overview', key: 'overview', icon: 'grid' },
  { href: '/admin/agencies', key: 'agencies', icon: 'building' },
  { href: '/admin/subscriptions', key: 'subscriptions', icon: 'card' },
  { href: '/admin/statistics', key: 'statistics', icon: 'chart' },
  { href: '/admin/settings', key: 'settings', icon: 'settings' },
];

const LOCALES = [
  { code: 'fr', label: 'FR' },
  { code: 'en', label: 'EN' },
  { code: 'ar', label: 'ع' },
] as const;

function isActive(pathname: string, href: string) {
  if (href === '/admin') return pathname === '/admin';
  return pathname === href || pathname.startsWith(`${href}/`);
}

function useClickOutside(ref: React.RefObject<HTMLElement | null>, onOutside: () => void, enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    function handler(event: MouseEvent) {
      if (ref.current && !ref.current.contains(event.target as Node)) onOutside();
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') onOutside();
    }
    document.addEventListener('mousedown', handler);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', handler);
      document.removeEventListener('keydown', onKey);
    };
  }, [ref, onOutside, enabled]);
}

export default function AdminShell({ children }: { children: ReactNode }) {
  const t = useTranslations('admin');
  const tc = useTranslations('common');
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();

  const [user, setUser] = useState<SessionUser | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [agencies, setAgencies] = useState<Agency[]>([]);
  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const [readIds, setReadIds] = useState<string[]>([]);

  const profileRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const session = getSession();
    if (!session || session.user.role !== 'super_admin') {
      router.replace('/login');
      return;
    }
    // Session lives in sessionStorage and can only be read after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUser(session.user);
  }, [router]);

  useEffect(() => {
    return onSessionChanged(() => {
      const session = getSession();
      if (session) setUser(session.user);
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([listAllAgencies().catch(() => []), getAdminNotifications().catch(() => [])])
      .then(([agencyList, notificationList]) => {
        if (cancelled) return;
        setAgencies(agencyList);
        setNotifications(notificationList);
      })
      .catch(() => {
        /* The header must keep working even when the API is unavailable. */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Close overlays on navigation.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSidebarOpen(false);
    setProfileOpen(false);
    setNotifOpen(false);
  }, [pathname]);

  const closeProfile = useCallback(() => setProfileOpen(false), []);
  const closeNotif = useCallback(() => setNotifOpen(false), []);
  const closeSearch = useCallback(() => setQuery(''), []);

  useClickOutside(profileRef, closeProfile, profileOpen);
  useClickOutside(notifRef, closeNotif, notifOpen);
  useClickOutside(searchRef, closeSearch, query.length > 0);

  const unread = notifications.filter((item) => !readIds.includes(item.id)).length;

  const searchResults = useMemo(() => {
    const value = query.trim().toLowerCase();
    if (value.length < 2) return [];
    return agencies
      .filter((agency) =>
        [agency.name, agency.city, agency.email, agency.manager_name ?? '']
          .join(' ')
          .toLowerCase()
          .includes(value),
      )
      .slice(0, 5);
  }, [agencies, query]);

  function logout() {
    clearSession();
    router.replace('/login');
  }

  function changeLocale(code: string) {
    router.replace(pathname, { locale: code as 'fr' | 'en' | 'ar' });
  }

  function submitSearch() {
    const value = query.trim();
    if (!value) return;
    router.push(`/admin/agencies?q=${encodeURIComponent(value)}`);
    setQuery('');
  }

  if (!user) {
    return (
      <div className="grid min-h-screen place-items-center bg-admin-bg">
        <div className="flex items-center gap-3 text-sm text-admin-muted">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-admin-gold/30 border-t-admin-gold" />
          {tc('loading')}
        </div>
      </div>
    );
  }

  const nav = (
    <div className="flex h-full flex-col">
      <p className="px-3 pb-2 text-[0.62rem] font-bold uppercase tracking-[0.14em] text-admin-muted">
        {t('nav.section')}
      </p>
      <ul className="space-y-1">
        {NAV.map((item) => {
          const active = isActive(pathname, item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'group flex items-center gap-3 rounded-lg px-3 py-2.5 text-[0.82rem] font-semibold transition-colors',
                  active
                    ? 'bg-admin-navy text-white shadow-admin-card'
                    : 'text-admin-navy/80 hover:bg-white hover:text-admin-navy',
                )}
              >
                <span className={active ? 'text-white' : 'text-admin-navy/55 group-hover:text-admin-navy'}>
                  <AdminIcon name={item.icon} size={18} />
                </span>
                <span className="truncate">{t(`nav.${item.key}`)}</span>
                {active && <span className="ms-auto h-1.5 w-1.5 rounded-full bg-admin-gold" aria-hidden="true" />}
              </Link>
            </li>
          );
        })}
      </ul>

      <div className="mt-auto space-y-3 pt-6">
        <div className="rounded-xl border border-admin-line-light bg-white p-3 shadow-admin-card">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-admin-navy text-[0.7rem] font-bold text-admin-gold">
              {initials(user.name)}
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-admin-navy">{user.name}</p>
              <p className="truncate text-[0.65rem] text-admin-muted">{user.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={logout}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-admin-line-light px-3 py-1.5 text-[0.7rem] font-semibold text-admin-ink/70 transition-colors hover:border-admin-danger-ink/30 hover:bg-admin-danger hover:text-admin-danger-ink"
          >
            <AdminIcon name="logout" size={14} />
            {t('nav.logout')}
          </button>
        </div>
        <p className="px-1 text-[0.6rem] leading-relaxed text-admin-muted/80">
          IMMO ONE DZ · {t('nav.version')}
        </p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-admin-bg text-admin-ink">
      <header className="sticky top-0 z-40 border-b border-admin-navy-deep/60 bg-admin-navy text-white">
        <div className="flex h-16 items-center gap-3 px-4 sm:px-5 lg:px-6">
          <button
            type="button"
            onClick={() => setSidebarOpen((value) => !value)}
            className="rounded-lg p-2 text-white/80 hover:bg-white/10 lg:hidden"
            aria-label={t('nav.openMenu')}
            aria-expanded={sidebarOpen}
          >
            <AdminIcon name={sidebarOpen ? 'close' : 'menu'} size={20} />
          </button>

          <div ref={searchRef} className="relative mx-auto hidden w-full max-w-md md:block">
            <form
              onSubmit={(event) => {
                event.preventDefault();
                submitSearch();
              }}
              role="search"
            >
              <label htmlFor="admin-global-search" className="sr-only">
                {t('search.label')}
              </label>
              <span className="pointer-events-none absolute inset-y-0 start-3 flex items-center text-white/45" aria-hidden="true">
                <AdminIcon name="search" size={16} />
              </span>
              <input
                id="admin-global-search"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t('search.placeholder')}
                autoComplete="off"
                className="h-9 w-full rounded-lg border border-white/20 bg-white/10 ps-9 pe-3 text-[0.8rem] text-white placeholder:text-white/50 focus:border-admin-gold focus:bg-white/15 focus:outline-none"
              />
            </form>

            {query.trim().length >= 2 && (
              <div className="admin-pop absolute inset-x-0 top-11 z-50 overflow-hidden rounded-xl border border-admin-line bg-white text-admin-ink shadow-xl">
                {searchResults.length === 0 ? (
                  <p className="px-4 py-3 text-xs text-admin-muted">{t('search.noResults')}</p>
                ) : (
                  <ul className="divide-y divide-admin-line/70">
                    {searchResults.map((agency) => (
                      <li key={agency.id}>
                        <Link
                          href={`/admin/agencies?q=${encodeURIComponent(agency.name)}`}
                          onClick={() => setQuery('')}
                          className="flex items-center gap-3 px-3.5 py-2.5 hover:bg-admin-bg"
                        >
                          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-admin-gold-soft text-[0.65rem] font-bold text-admin-gold-ink">
                            {initials(agency.name)}
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate text-xs font-semibold text-admin-navy">{agency.name}</span>
                            <span className="block truncate text-[0.65rem] text-admin-muted">
                              {agency.city} · {agency.email}
                            </span>
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
                <button
                  type="button"
                  onClick={submitSearch}
                  className="flex w-full items-center justify-between gap-2 border-t border-admin-line bg-admin-bg px-3.5 py-2 text-[0.7rem] font-semibold text-admin-navy hover:bg-admin-gold-soft"
                >
                  {t('search.seeAll')}
                  <AdminIcon name="arrow-right" size={14} className={locale === 'ar' ? 'rotate-180' : undefined} />
                </button>
              </div>
            )}
          </div>

          <div className="ms-auto flex items-center gap-1.5 sm:gap-2">
            <div className="hidden items-center rounded-lg border border-white/15 p-0.5 sm:flex" role="group" aria-label={t('nav.language')}>
              {LOCALES.map((option) => (
                <button
                  key={option.code}
                  type="button"
                  onClick={() => changeLocale(option.code)}
                  aria-pressed={locale === option.code}
                  className={cn(
                    'min-w-8 rounded-md px-1.5 py-1 text-[0.65rem] font-bold transition-colors',
                    locale === option.code ? 'bg-admin-gold text-admin-navy' : 'text-white/65 hover:bg-white/10 hover:text-white',
                  )}
                >
                  {option.label}
                </button>
              ))}
            </div>

            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((value) => !value);
                  setProfileOpen(false);
                }}
                aria-expanded={notifOpen}
                aria-haspopup="true"
                aria-label={t('notifications.open')}
                className="relative rounded-lg p-2 text-white/80 hover:bg-white/10"
              >
                <AdminIcon name="bell" size={18} />
                {unread > 0 && (
                  <span className="absolute end-1.5 top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-admin-gold px-1 text-[0.55rem] font-bold text-admin-navy">
                    {unread > 9 ? '9+' : unread}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="admin-pop absolute end-0 top-11 z-50 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-admin-line bg-white text-admin-ink shadow-xl">
                  <div className="flex items-center justify-between gap-2 border-b border-admin-line px-4 py-3">
                    <p className="text-sm font-bold text-admin-navy">{t('notifications.title')}</p>
                    {unread > 0 && (
                      <button
                        type="button"
                        onClick={() => setReadIds(notifications.map((item) => item.id))}
                        className="text-[0.68rem] font-semibold text-admin-gold-ink hover:underline"
                      >
                        {t('notifications.markAllRead')}
                      </button>
                    )}
                  </div>
                  {notifications.length === 0 ? (
                    <p className="px-4 py-6 text-center text-xs text-admin-muted">{t('notifications.empty')}</p>
                  ) : (
                    <ul className="max-h-80 divide-y divide-admin-line/70 overflow-y-auto admin-scroll">
                      {notifications.map((item) => {
                        const isRead = readIds.includes(item.id);
                        return (
                          <li key={item.id}>
                            <Link
                              href={item.href}
                              onClick={() => setReadIds((ids) => (ids.includes(item.id) ? ids : [...ids, item.id]))}
                              className={cn('flex gap-3 px-4 py-3 hover:bg-admin-bg', isRead && 'opacity-70')}
                            >
                              <span
                                className={cn(
                                  'mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg',
                                  item.kind === 'agency' ? 'bg-admin-warning text-admin-warning-ink' : 'bg-admin-gold-soft text-admin-gold-ink',
                                )}
                              >
                                <AdminIcon name={item.kind === 'agency' ? 'building' : 'card'} size={15} />
                              </span>
                              <span className="min-w-0">
                                <span className="block text-xs font-semibold text-admin-navy">
                                  {item.kind === 'agency'
                                    ? t('notifications.pendingAgency', { name: item.agencyName ?? '—' })
                                    : t('notifications.expiring', {
                                        name: item.agencyName ?? '—',
                                        plan: item.planName ?? '—',
                                      })}
                                </span>
                                <span className="mt-0.5 block text-[0.65rem] text-admin-muted">
                                  {item.kind === 'agency' ? t('notifications.pendingHint') : t('notifications.expiringHint')}
                                </span>
                              </span>
                              {!isRead && <span className="ms-auto mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-admin-gold" aria-hidden="true" />}
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                  <Link
                    href="/admin/overview"
                    onClick={() => setNotifOpen(false)}
                    className="block border-t border-admin-line bg-admin-bg px-4 py-2 text-center text-[0.7rem] font-semibold text-admin-navy hover:bg-admin-gold-soft"
                  >
                    {t('notifications.viewOverview')}
                  </Link>
                </div>
              )}
            </div>

            <div ref={profileRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((value) => !value);
                  setNotifOpen(false);
                }}
                aria-expanded={profileOpen}
                aria-haspopup="true"
                className="flex items-center gap-2 rounded-lg py-1 ps-1 pe-1.5 hover:bg-white/10"
              >
                <span className="grid h-8 w-8 place-items-center rounded-full bg-admin-gold text-[0.65rem] font-bold text-admin-navy">
                  {initials(user.name)}
                </span>
                <span className="hidden text-start sm:block">
                  <span className="block max-w-[9rem] truncate text-xs font-semibold leading-tight">{user.name}</span>
                  <span className="block text-[0.6rem] text-white/60">{t('nav.superAdmin')}</span>
                </span>
                <AdminIcon name="chevron-down" size={14} className="hidden text-white/60 sm:block" />
              </button>

              {profileOpen && (
                <div className="admin-pop absolute end-0 top-11 z-50 w-60 overflow-hidden rounded-xl border border-admin-line bg-white text-admin-ink shadow-xl">
                  <div className="border-b border-admin-line px-4 py-3">
                    <p className="truncate text-sm font-bold text-admin-navy">{user.name}</p>
                    <p className="truncate text-[0.7rem] text-admin-muted">{user.email}</p>
                    <span className="mt-2 inline-flex items-center gap-1 rounded-full border border-admin-success-ink/25 bg-admin-success px-2 py-0.5 text-[0.6rem] font-bold uppercase tracking-wide text-admin-success-ink">
                      <AdminIcon name="shield" size={11} />
                      {t('nav.superAdmin')}
                    </span>
                  </div>
                  <div className="p-1.5">
                    <Link
                      href="/admin/settings"
                      onClick={() => setProfileOpen(false)}
                      className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-admin-ink hover:bg-admin-bg"
                    >
                      <AdminIcon name="settings" size={15} />
                      {t('nav.settings')}
                    </Link>
                    <Link
                      href="/admin/overview"
                      onClick={() => setProfileOpen(false)}
                      className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-admin-ink hover:bg-admin-bg"
                    >
                      <AdminIcon name="grid" size={15} />
                      {t('nav.overview')}
                    </Link>
                    <button
                      type="button"
                      onClick={logout}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-admin-danger-ink hover:bg-admin-danger"
                    >
                      <AdminIcon name="logout" size={15} />
                      {t('nav.logout')}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      <div className="flex">
        <aside className="hidden w-60 shrink-0 border-e border-admin-line bg-admin-sidebar lg:block">
          <div className="sticky top-16 h-[calc(100vh-4rem)] overflow-y-auto admin-scroll p-3">{nav}</div>
        </aside>

        {sidebarOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <div className="absolute inset-0 bg-admin-overlay" onClick={() => setSidebarOpen(false)} aria-hidden="true" />
            <aside className="absolute inset-y-0 start-0 w-64 border-e border-admin-line bg-admin-sidebar p-3 shadow-2xl">
              <div className="mb-3 flex items-center justify-between px-1">
                <span className="text-[0.65rem] font-bold uppercase tracking-[0.14em] text-admin-muted">
                  {t('nav.section')}
                </span>
                <button
                  type="button"
                  onClick={() => setSidebarOpen(false)}
                  className="rounded-lg p-1.5 text-admin-muted hover:bg-white"
                  aria-label={t('nav.closeMenu')}
                >
                  <AdminIcon name="close" size={18} />
                </button>
              </div>
              {nav}
            </aside>
          </div>
        )}

        <main className="min-w-0 flex-1 px-4 py-5 sm:px-6 sm:py-6 lg:px-8 lg:py-7">
          <div className="mx-auto w-full max-w-[88rem]">{children}</div>
        </main>
      </div>
    </div>
  );
}
