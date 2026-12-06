import { i18n } from '@/shared/i18n';
import { en } from '@/shared/i18n/locales/en';
import { ApiError } from './transport';

/** Translate stable error codes. The server's copy can also carry extra details about a limit. */
export function describeApiError(error: unknown, fallback = i18n.t('errors:unexpected')): string {
  if (!(error instanceof ApiError)) return fallback;
  const key = `errors:${error.code}` as `errors:${keyof typeof en.errors}`;
  if (i18n.language === 'pt-BR' && (error.code === 'quota_exceeded' || error.retryAfter)) return error.message || fallback;
  if (Object.hasOwn(en.errors, error.code)) return i18n.t(key);
  return error.message || fallback;
}
