/**
 * The platform is currently super-admin only. Agency-side roles (agency admin,
 * manager, agent) were removed with their workspaces.
 */
export type Role = 'super_admin';

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  role: Role;
  agency_id: string | null;
  agency_name?: string | null;
};

export type Session = { access: string; refresh: string; user: SessionUser };

const KEY = 'immo_session';

// Tonight: sessionStorage. Later: refresh token in an httpOnly cookie via a route handler.
export function setSession(s: Session) {
  if (typeof window !== 'undefined') sessionStorage.setItem(KEY, JSON.stringify(s));
}

export function getSession(): Session | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isSession(parsed)) {
      sessionStorage.removeItem(KEY);
      return null;
    }
    return parsed;
  } catch {
    sessionStorage.removeItem(KEY);
    return null;
  }
}

export function getAccess() {
  return getSession()?.access ?? null;
}

export function getUser(): SessionUser | null {
  return getSession()?.user ?? null;
}

/** Patch the stored user (e.g. after editing the agency profile). */
export function updateSessionUser(patch: Partial<SessionUser>) {
  const session = getSession();
  if (!session) return;
  setSession({ ...session, user: { ...session.user, ...patch } });
  notifySessionChanged();
}

const SESSION_EVENT = 'immo:session-changed';

/** Let client components (e.g. the shell header) react to session edits. */
export function notifySessionChanged() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(SESSION_EVENT));
}

export function onSessionChanged(listener: () => void) {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener(SESSION_EVENT, listener);
  return () => window.removeEventListener(SESSION_EVENT, listener);
}

export function clearSession() {
  if (typeof window !== 'undefined') sessionStorage.removeItem(KEY);
}

const HOME: Record<Role, string> = { super_admin: '/admin' };

export function homeFor(role: Role) {
  return HOME[role];
}

const ROLES: readonly Role[] = ['super_admin'];

function isSession(value: unknown): value is Session {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<Session>;
  const user = candidate.user as Partial<SessionUser> | undefined;
  return (
    typeof candidate.access === 'string' &&
    typeof candidate.refresh === 'string' &&
    !!user &&
    typeof user.id === 'string' &&
    typeof user.name === 'string' &&
    typeof user.email === 'string' &&
    typeof user.role === 'string' &&
    ROLES.includes(user.role as Role)
  );
}
