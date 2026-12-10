'use client';

import { useCallback } from 'react';
import { useTranslations } from 'next-intl';
import { ApiError } from '@/lib/api/errors';

/**
 * Maps a backend error code (snake_case) to a translated, user-friendly
 * message. Services never send translated text: the frontend owns i18n.
 */
export function useErrorMessage() {
  const t = useTranslations();

  return useCallback(
    (error: unknown): string => {
      const code = error instanceof ApiError ? error.code : 'unknown_error';
      const key = `errors.${code}`;
      return t.has(key) ? t(key) : t('errors.unknown_error');
    },
    [t],
  );
}
