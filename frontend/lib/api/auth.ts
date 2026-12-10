import { api, delay, USE_MOCKS } from './client';
import { ApiError } from './errors';
import type { LoginResult } from './types';

const SUPER_ADMIN_EMAIL = 'superadmin@immo.dz';

export async function login(email: string, password: string): Promise<LoginResult> {
  if (USE_MOCKS) {
    await delay();
    if (!email.trim() || !password) throw new ApiError(400, 'invalid_credentials');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ApiError(400, 'invalid_email');
    // Demo mode only exposes the platform super administrator. Agency-side
    // roles were removed with their workspaces.
    if (email.trim().toLowerCase() !== SUPER_ADMIN_EMAIL) {
      throw new ApiError(401, 'invalid_credentials');
    }

    return {
      access: 'mock-access',
      refresh: 'mock-refresh',
      user: {
        id: 'u1',
        name: 'Nadia Boumediene',
        email: email.trim().toLowerCase(),
        role: 'super_admin',
        agency_id: null,
        agency_name: null,
      },
    };
  }

  return api<LoginResult>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}
