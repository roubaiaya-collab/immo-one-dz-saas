const DEFAULT_API_URL = 'http://localhost:8080';

function normalizeBaseUrl(value: string | undefined): string {
  const baseUrl = (value ?? DEFAULT_API_URL).trim().replace(/\/+$/, '');
  return baseUrl || DEFAULT_API_URL;
}

export const env = Object.freeze({
  apiUrl: normalizeBaseUrl(process.env.NEXT_PUBLIC_API_URL),
  useMocks: process.env.NEXT_PUBLIC_USE_MOCKS !== 'false',
});
