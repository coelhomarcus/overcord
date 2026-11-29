import { getTimeFormat, timeOptions, type TimeFormat } from '@/shared/lib/timeFormat';
import { ApiError } from '@/shared/api/api';
import type { FriendRequestOutcome } from '@/shared/api/api';
import { ERROR_CODES } from '@/shared/api/errorCodes';
import { LOCALE } from '@/shared/lib/locale';

/** "  @Lune " → "Lune". The server lowercases for lookup itself
 * (users.ts#findByUsernameLower), so this only strips what a person naturally
 * types around a handle. */
export function normalizeUsernameInput(raw: string): string {
  return raw.trim().replace(/^@+/, '').trim();
}

export function formatRetryAfter(iso: string, timeFormat: TimeFormat): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString(LOCALE, { day: '2-digit', month: '2-digit', ...timeOptions(timeFormat) });
}

export function describeSendError(err: unknown): string {
  if (err instanceof ApiError) {
    // one deliberately generic answer for "doesn't exist" AND "can't be
    // reached" — the server never says which (a block must not be revealed)
    if (err.code === ERROR_CODES.user_unavailable) return 'Não foi possível enviar a solicitação. Confira o nome de usuário.';
    if (err.code === ERROR_CODES.cooldown) {
      const when = err.retryAfter ? formatRetryAfter(err.retryAfter, getTimeFormat()) : '';
      return when ? `Aguarde para tentar de novo. Disponível a partir de ${when}.` : 'Aguarde um pouco antes de tentar de novo.';
    }
    if (err.code === ERROR_CODES.rate_limited || err.code === ERROR_CODES.quota_exceeded) return err.message;
  }
  return 'Não foi possível enviar a solicitação.';
}

export function describeOutcome(outcome: FriendRequestOutcome, username: string): { text: string; tone: 'success' | 'info' } {
  const text = {
    created: `Solicitação enviada para @${username}.`,
    already_pending: `Você já enviou uma solicitação para @${username}.`,
    pending_received: `@${username} já te enviou uma solicitação. Aceite em Solicitações.`,
    already_friends: `Você e @${username} já são amigos.`,
  }[outcome];
  return { text, tone: outcome === 'created' ? 'success' : 'info' };
}
