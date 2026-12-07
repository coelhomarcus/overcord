import { i18n as uiI18n } from '@/shared/i18n';
import { getTimeFormat, timeOptions, type TimeFormat } from '@/shared/lib/timeFormat';
import { ApiError } from '@/shared/api/api';
import type { FriendRequestOutcome } from '@/shared/api/api';
import { ERROR_CODES } from '@/shared/api/errorCodes';
import { currentLocale } from '@/shared/lib/locale';

/** "  @Lune " → "Lune". The server lowercases for lookup itself
 * (users.ts#findByUsernameLower), so this only strips what a person naturally
 * types around a handle. */
export function normalizeUsernameInput(raw: string): string {
  return raw.trim().replace(/^@+/, '').trim();
}

export function formatRetryAfter(iso: string, timeFormat: TimeFormat): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString(currentLocale(), { day: '2-digit', month: '2-digit', ...timeOptions(timeFormat) });
}

export function describeSendError(err: unknown): string {
  if (err instanceof ApiError) {
    // one deliberately generic answer for "doesn't exist" AND "can't be
    // reached" — the server never says which (a block must not be revealed)
    if (err.code === ERROR_CODES.user_unavailable) return uiI18n.t('friends:couldNotSendRequestCheckTheUsername');
    if (err.code === ERROR_CODES.cooldown) {
      const when = err.retryAfter ? formatRetryAfter(err.retryAfter, getTimeFormat()) : '';
      return when ? uiI18n.t('friends:waitToTryAgainAvailableFromWhen', { when }) : uiI18n.t('friends:waitAMinuteBeforeYouTryAgain');
    }
    if (err.code === ERROR_CODES.rate_limited || err.code === ERROR_CODES.quota_exceeded) return err.message;
  }
  return uiI18n.t('friends:couldNotSendTheRequest');
}

export function describeOutcome(outcome: FriendRequestOutcome, username: string): { text: string; tone: 'success' | 'info' } {
  const text = {
    created: uiI18n.t('friends:requestSentToUsername', { username }),
    already_pending: uiI18n.t('friends:youAlreadySentARequestToUsername', { username }),
    pending_received: uiI18n.t('friends:usernameHasAlreadySentYouARequestAcceptInRequests', { username }),
    already_friends: uiI18n.t('friends:youAndUsernameAreAlreadyFriends', { username }),
  }[outcome];
  return { text, tone: outcome === 'created' ? 'success' : 'info' };
}
