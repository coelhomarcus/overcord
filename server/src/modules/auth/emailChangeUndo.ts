import crypto from 'node:crypto';
import { and, eq, gt, gte, isNull } from 'drizzle-orm';
import { db } from '../../db/client.js';
import { authCodes, userAuthenticators, users, type User } from '../../db/schema.js';
import { normalizeEmail } from '../users/users.js';
import { removeAuthenticator } from './authenticators.js';

// Undoing an email change from the old address. The notice sent there carries a link with a random token; only
// its sha256 is stored, as an `auth_codes` row (purpose `email_change_undo`, the hash in the indexed
// `challenge_hash`, the address to restore in `email`). Following the link and choosing a new password puts the
// old address back, replaces the password (whoever changed the email knew it) and ends every session.
//
// The link is as strong as a recovery code to the old address, which could already recover the account before
// the change, and it only lasts EMAIL_CHANGE_UNDO_MS. Each change leaves its own link: a second change does not
// cancel the first one's, or whoever took the account could cancel the owner's undo by changing the email
// again. Using a link cancels it and every later one, never an earlier one, for the same reason.

export const EMAIL_CHANGE_UNDO_MS = 7 * 24 * 60 * 60 * 1000;
const PURPOSE = 'email_change_undo';
const TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;

const hashToken = (token: string) => crypto.createHash('sha256').update(`email-undo:${token}`).digest('hex');

/** A new undo link's token for the change that just moved the account away from `oldEmail`. */
export async function issueEmailChangeUndo(userId: string, oldEmail: string): Promise<string> {
  const token = crypto.randomBytes(32).toString('base64url');
  await db.insert(authCodes).values({
    id: crypto.randomUUID(),
    userId,
    purpose: PURPOSE,
    email: normalizeEmail(oldEmail),
    challengeHash: hashToken(token),
    // never compared: the token is the proof, and no six digits can match random bytes
    codeHash: crypto.randomBytes(32).toString('hex'),
    expiresAt: new Date(Date.now() + EMAIL_CHANGE_UNDO_MS),
  });
  return token;
}

export function isUndoToken(token: string): boolean {
  return TOKEN_RE.test(token);
}

/** Whether the link can still be used: cheap, so a made-up token never costs a password hash. */
export async function hasLiveUndo(token: string): Promise<boolean> {
  const [row] = await db.select({ id: authCodes.id }).from(authCodes)
    .where(and(eq(authCodes.purpose, PURPOSE), eq(authCodes.challengeHash, hashToken(token)), isNull(authCodes.consumedAt), gt(authCodes.expiresAt, new Date())))
    .limit(1);
  return !!row;
}

export type EmailChangeUndo =
  | { ok: true; user: User; removedAuthenticator: boolean }
  | { ok: false; reason: 'invalid_link' | 'email_taken' };

/** Restores the address the link was sent to and sets `passwordHash`, in one transaction that also spends the
 * link (and every later one). An authenticator app set up since the change goes too: it would belong to whoever
 * made the change, and would keep the owner out. The caller ends the sessions. */
export async function undoEmailChange(token: string, passwordHash: string): Promise<EmailChangeUndo> {
  if (!isUndoToken(token)) return { ok: false, reason: 'invalid_link' };
  try {
    return await db.transaction(async (tx): Promise<EmailChangeUndo> => {
      const now = new Date();
      const [record] = await tx.update(authCodes).set({ consumedAt: now })
        .where(and(eq(authCodes.purpose, PURPOSE), eq(authCodes.challengeHash, hashToken(token)), isNull(authCodes.consumedAt), gt(authCodes.expiresAt, now)))
        .returning();
      if (!record) return { ok: false, reason: 'invalid_link' };
      await tx.update(authCodes).set({ consumedAt: now })
        .where(and(eq(authCodes.userId, record.userId), eq(authCodes.purpose, PURPOSE), isNull(authCodes.consumedAt), gte(authCodes.createdAt, record.createdAt)));
      const [user] = await tx.update(users).set({ email: record.email, passwordHash, updatedAt: now })
        .where(eq(users.id, record.userId)).returning();
      if (!user) return { ok: false, reason: 'invalid_link' };
      const [app] = await tx.select({ createdAt: userAuthenticators.createdAt }).from(userAuthenticators)
        .where(eq(userAuthenticators.userId, user.id)).limit(1);
      const removedAuthenticator = !!app && app.createdAt >= record.createdAt && (await removeAuthenticator(user.id, tx));
      return { ok: true, user, removedAuthenticator };
    });
  } catch (err: unknown) {
    // another account took the old address meanwhile (users_email_lower_key); the transaction left the link unspent
    if ((err as { cause?: { code?: string } } | undefined)?.cause?.code === '23505') return { ok: false, reason: 'email_taken' };
    throw err;
  }
}
