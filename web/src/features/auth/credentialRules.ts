import { i18n } from '@/shared/i18n';
import type { RecoveryIdentifier } from '@/shared/api/api';

// What the account forms check before asking the server. The server stays the authority: these
// mirror isValidEmail in server/src/modules/users/users.ts, isValidUsername in
// server/src/modules/auth/usernameRules.ts and the MIN_/MAX_ lengths in server/src/config/env.ts,
// so change them together.

export const MIN_USERNAME_LEN = 3;
export const MAX_USERNAME_LEN = 20;
export const USERNAME_RE = new RegExp(`^[A-Za-z0-9_.-]{${MIN_USERNAME_LEN},${MAX_USERNAME_LEN}}$`);

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// RFC 5321's own limit — just enough to keep the input from growing forever.
export const MAX_EMAIL_LEN = 254;

export const MIN_PASSWORD_LEN = 8;

const USERNAME_CHAR_RE = /[A-Za-z0-9_.-]/;

/** What is wrong with a username, as the person types it, or null. A character the rules refuse is
 * reported at once, naming it; a name too short only once it is `complete` (the field was left, or the
 * form sent), so the first letters typed are not called wrong. */
export function usernameProblem(value: string, complete: boolean): string | null {
  for (const char of value) {
    if (USERNAME_CHAR_RE.test(char)) continue;
    if (/\s/.test(char)) return i18n.t('auth:usernameSpaces');
    // "ã" splits into "a" and its accent; a letter with an accent has a plain one to suggest
    const plain = char.normalize('NFD').replace(/\p{M}/gu, '');
    if (plain !== char && USERNAME_CHAR_RE.test(plain)) return i18n.t('auth:usernameAccent', { character: char, suggestion: plain });
    return i18n.t('auth:usernameCharacter', { character: char });
  }
  if (complete && value.length > 0 && value.length < MIN_USERNAME_LEN) {
    return i18n.t('auth:minimumUsername', { count: MIN_USERNAME_LEN });
  }
  return null;
}

/** What is wrong with an email, or null. Only once it is `complete`: an address is never valid halfway
 * through typing it. */
export function emailProblem(value: string, complete: boolean): string | null {
  if (!complete || !value.trim() || EMAIL_RE.test(value.trim())) return null;
  return i18n.t('auth:invalidEmailExample');
}

/** What is wrong with a new password, or null. Only once it is `complete`, like the email. */
export function passwordProblem(value: string, complete: boolean): string | null {
  if (!complete || !value || value.length >= MIN_PASSWORD_LEN) return null;
  return i18n.t('auth:minimumPassword', { count: MIN_PASSWORD_LEN });
}

/** What was typed, as the server takes it: usernames cannot hold an `@`, so one means an email. */
export function recoveryIdentifierOf(value: string): RecoveryIdentifier {
  const trimmed = value.trim();
  return { type: trimmed.includes('@') ? 'email' : 'username', value: trimmed };
}

const LINK_TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;

/** The token of an emailed link (an email change's undo, a sign-up's confirmation), which travels in the URL's
 * fragment (`#<token>`), or null. */
export function linkTokenOf(hash: string): string | null {
  const token = hash.replace(/^#/, '');
  return LINK_TOKEN_RE.test(token) ? token : null;
}
