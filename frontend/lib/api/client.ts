import { clearSession, getSession, setSession } from '@/lib/auth/session';
import { env } from '@/lib/config/env';
import { ApiError } from './errors';

export { ApiError };
export const USE_MOCKS = env.useMocks;

const REQUEST_TIMEOUT_MS = 15_000;
export const delay = (ms = 300) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function apiBase(): string {
  return `${env.apiUrl}/api/v1`;
}

function loginUrl(): string {
  if (typeof window === 'undefined') return '/login';
  const match = window.location.pathname.match(/^\/(fr|en|ar)(?:\/|$)/);
  return match ? `/${match[1]}/login` : '/login';
}

async function fetchWithTimeout(url: string, init: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  if (init.signal) {
    if (init.signal.aborted) controller.abort();
    else init.signal.addEventListener('abort', () => controller.abort(), { once: true });
  }

  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (error) {
    if (controller.signal.aborted && !init.signal?.aborted) {
      throw new ApiError(408, 'request_timeout');
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

let refreshPromise: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  const session = getSession();
  if (!session?.refresh) return null;

  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const response = await fetchWithTimeout(`${apiBase()}/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refresh: session.refresh }),
        });
        if (!response.ok) return null;
        const data = (await response.json()) as { access: string };
        setSession({ ...session, access: data.access });
        return data.access;
      } catch {
        return null;
      } finally {
        refreshPromise = null;
      }
    })();
  }

  return refreshPromise;
}

function forceLogout(): void {
  clearSession();
  if (typeof window !== 'undefined') window.location.assign(loginUrl());
}

function parseError(status: number, body: unknown): ApiError {
  const data = (body ?? {}) as { code?: string; details?: Record<string, string[]> };
  return new ApiError(status, data.code ?? 'unknown_error', data.details);
}

export async function api<T>(path: string, init: RequestInit = {}, allowRefresh = true): Promise<T> {
  const token = getSession()?.access ?? null;
  let response: Response;

  try {
    response = await fetchWithTimeout(`${apiBase()}${path}`, {
      ...init,
      headers: {
        Accept: 'application/json',
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...init.headers,
      },
    });
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(0, 'network_error');
  }

  if (response.status === 401 && allowRefresh) {
    const freshToken = await refreshAccessToken();
    if (freshToken) return api<T>(path, init, false);
    forceLogout();
    throw new ApiError(401, 'invalid_credentials');
  }

  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw parseError(response.status, body);
  }

  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}
