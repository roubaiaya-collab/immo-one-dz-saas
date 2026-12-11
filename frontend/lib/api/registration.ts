import { api, delay, USE_MOCKS } from './client';
import { createAgencyRegistration, type AgencyRegistrationInput } from './mocks';
import type { Agency } from './types';

export type { AgencyRegistrationInput };

export async function registerAgency(input: AgencyRegistrationInput): Promise<Agency> {
  if (USE_MOCKS) {
    await delay(500);
    return createAgencyRegistration(input);
  }
  return api<Agency>('/public/agency-registrations', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}
