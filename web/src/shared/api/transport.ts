import { i18n as uiI18n } from '@/shared/i18n';
import { currentLocale } from '@/shared/lib/locale';
import { logger } from '@/shared/lib/logger';

const log = logger.child({ component: 'api' });

export class ApiError extends Error {
  status: number;
  code: string;
  // only the friend-request cooldown response carries this
  retryAfter?: string;
  constructor(status: number, code: string, message: string, retryAfter?: string) {
    super(message);
    this.status = status;
    this.code = code;
    this.retryAfter = retryAfter;
  }
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  if (!headers.has('Accept-Language')) headers.set('Accept-Language', currentLocale());
  if (init?.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  const res = await fetch(path, {
    ...init,
    credentials: 'same-origin',
    // Only when there IS a body — Fastify's default JSON parser 400s a
    // request that declares Content-Type: application/json but sends an
    // empty body (e.g. POST /api/auth/logout), which used to fail silently
    // (swallowed by AuthContext's logout() try/catch) and leave the real
    // session cookie alive on the server after a client-side "logout".
    headers,
  });

  if (res.status === 204) return undefined as T;

  let body: unknown = null;
  try { body = await res.json(); } catch {  }

  if (!res.ok) {
    const err = (body && typeof body === 'object' ? (body as { error?: { code?: string; message?: string; retryAfter?: string } }).error : null) || {};
    // expected 4xx answers (validation, cooldowns, denials) are normal control flow;
    // a server failure is worth a record, and a report
    if (res.status >= 500) log.error('API request failed', undefined, { path: path.split('?')[0], method: init?.method ?? 'GET', status: res.status, code: err.code });
    throw new ApiError(res.status, err.code || 'unknown_error', err.message || uiI18n.t('sharedUi:unexpectedError'), err.retryAfter);
  }
  return body as T;
}

/** The second step of a login: a code emailed to the account, or one its authenticator app shows. A server
 * older than authenticator apps sends no `method`, which means email. */
export type LoginChallenge =
  | {
    challenge: string; method?: 'email'; /** the account email, masked (`a***@example.com`) */ email: string;
    /** `new_browser`: no two-step login, but this browser has not signed in to the account lately */
    reason?: 'new_browser';
  }
  | { challenge: string; method: 'authenticator' };

/** `deletionCancelled`: this sign-in cancelled the account's scheduled deletion. */
