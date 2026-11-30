import crypto from 'node:crypto';
import { and, desc, eq, gt, isNull, lt, ne, sql } from 'drizzle-orm';
import { config } from '../../config/env.js';
import { db } from '../../db/client.js';
import { pendingRegistrations, users, type User } from '../../db/schema.js';
import { normalizeEmail } from '../users/users.js';
import { isEmailDeliveryConfigured } from './email.js';
import { isReservedUsername } from './usernameRules.js';

// Sign-ups that wait for their email to be confirmed (EMAIL_CONFIRMATION_REQUIRED). The person's choices sit in
// `pending_registrations` until the emailed code or link comes back; only then is the account created, so an
// unconfirmed address never reaches search, friend requests or the admin lists. Existing accounts, and the ones
// an administrator, the seed or the official account create, never pass through here.
//
// Nobody must be locked out by a mistake along the way, so:
// - signing up again with the same address starts a new attempt and keeps the earlier ones: each email's code
//   and link confirm what was typed with it, and confirming one drops the others;
// - an address holds its username for RESERVATION_MS against other addresses, unless the same password comes
//   back (the same person correcting a mistyped address);
// - an expired code or link renews with a resend, as long as the username and the address are still free;
// - the row stays RETENTION_MS after its reservation lapses, so an old link still says what happened to it.

export const RESERVATION_MS = 24 * 60 * 60 * 1000;
const RETENTION_MS = 7 * 24 * 60 * 60 * 1000;
// a person retrying a typo or two, not a script filling the table for one inbox
const MAX_ATTEMPTS_PER_EMAIL = 5;
// browsers that may sign in once the address is confirmed: the one that signed up and a few that logged in since
const MAX_TICKETS = 5;
// links kept per attempt: one per email it was sent, and sends are limited (CODE_SEND_RULE)
const MAX_LINKS = 10;
// The page that reads the link's token from its fragment (web/src/features/auth/RegistrationConfirmScreen.tsx).
export const CONFIRM_LINK_PATH = '/register/confirm';

const SECRET_RE = /^[A-Za-z0-9_-]{43}$/;

export type PendingRegistration = typeof pendingRegistrations.$inferSelect;

/** Whether a new sign-up waits for its email. Off, or without a way to send the email, accounts are created at
 * once: a missing mail setup must never stop sign-ups. */
export function confirmationRequired(): boolean {
  return config.EMAIL_CONFIRMATION_REQUIRED && isEmailDeliveryConfigured();
}

const hash = (kind: 'link' | 'ticket' | 'code', value: string) => crypto.createHash('sha256').update(`signup-${kind}:${value}`).digest('hex');
const newSecret = () => crypto.randomBytes(32).toString('base64url');
const newCode = () => String(crypto.randomInt(100000, 1000000));

export function isSecret(value: string): boolean {
  return SECRET_RE.test(value);
}

export function isReservationLive(row: Pick<PendingRegistration, 'reservedUntil'>, now = Date.now()): boolean {
  return row.reservedUntil.getTime() > now;
}

export interface NewPending { email: string; username: string; displayName: string; passwordHash: string }

/** Starts an attempt: what the email will carry (`code`, `linkToken`) and what this browser keeps (`ticket`). */
export async function createPendingRegistration(input: NewPending): Promise<{ row: PendingRegistration; code: string; linkToken: string; ticket: string }> {
  const email = normalizeEmail(input.email);
  const code = newCode();
  const linkToken = newSecret();
  const ticket = newSecret();
  const row = await db.transaction(async (tx) => {
    const earlier = await tx.select({ id: pendingRegistrations.id }).from(pendingRegistrations)
      .where(and(eq(pendingRegistrations.email, email), isNull(pendingRegistrations.confirmedAt)))
      .orderBy(desc(pendingRegistrations.createdAt));
    for (const { id } of earlier.slice(MAX_ATTEMPTS_PER_EMAIL - 1)) await tx.delete(pendingRegistrations).where(eq(pendingRegistrations.id, id));
    const [inserted] = await tx.insert(pendingRegistrations).values({
      id: crypto.randomUUID(),
      email,
      username: input.username,
      displayName: input.displayName,
      passwordHash: input.passwordHash,
      linkHashes: [hash('link', linkToken)],
      codeHash: hash('code', code),
      ticketHashes: [hash('ticket', ticket)],
      reservedUntil: new Date(Date.now() + RESERVATION_MS),
    }).returning();
    return inserted!;
  });
  return { row, code, linkToken, ticket };
}

/** Whether `email` has an attempt that has not been confirmed yet: retrying it is not a new sign-up. */
export async function hasUnconfirmedAttempt(email: string): Promise<boolean> {
  const [row] = await db.select({ id: pendingRegistrations.id }).from(pendingRegistrations)
    .where(and(eq(pendingRegistrations.email, normalizeEmail(email)), isNull(pendingRegistrations.confirmedAt)))
    .limit(1);
  return Boolean(row);
}

/** The attempts of other addresses still holding `username`. */
export async function reservationsOfUsername(username: string, exceptEmail: string): Promise<PendingRegistration[]> {
  return db.select().from(pendingRegistrations).where(and(
    sql`lower(${pendingRegistrations.username}) = ${username.trim().toLowerCase()}`,
    ne(pendingRegistrations.email, normalizeEmail(exceptEmail)),
    isNull(pendingRegistrations.confirmedAt),
    gt(pendingRegistrations.reservedUntil, new Date()),
  ));
}

export async function deletePendingRegistration(id: string): Promise<void> {
  await db.delete(pendingRegistrations).where(eq(pendingRegistrations.id, id));
}

/** The attempt this browser holds a ticket for (its signup cookie), the latest one if several. */
export async function findByTicket(ticket: string | undefined): Promise<PendingRegistration | null> {
  if (!ticket || !isSecret(ticket)) return null;
  const [row] = await db.select().from(pendingRegistrations)
    .where(sql`${pendingRegistrations.ticketHashes} @> ${JSON.stringify([hash('ticket', ticket)])}::jsonb`)
    .orderBy(desc(pendingRegistrations.createdAt))
    .limit(1);
  return row ?? null;
}

export async function findByLink(token: string): Promise<PendingRegistration | null> {
  if (!isSecret(token)) return null;
  const [row] = await db.select().from(pendingRegistrations)
    .where(sql`${pendingRegistrations.linkHashes} @> ${JSON.stringify([hash('link', token)])}::jsonb`)
    .limit(1);
  return row ?? null;
}

export function holdsTicket(row: Pick<PendingRegistration, 'ticketHashes'>, ticket: string | undefined): boolean {
  return Boolean(ticket && isSecret(ticket) && row.ticketHashes.includes(hash('ticket', ticket)));
}

/** The unconfirmed attempts with this username, newest first: a login with one of their passwords is told to
 * confirm the email rather than that the password is wrong. */
export async function unconfirmedByUsername(username: string): Promise<PendingRegistration[]> {
  return db.select().from(pendingRegistrations).where(and(
    sql`lower(${pendingRegistrations.username}) = ${username.trim().toLowerCase()}`,
    isNull(pendingRegistrations.confirmedAt),
  )).orderBy(desc(pendingRegistrations.createdAt)).limit(MAX_ATTEMPTS_PER_EMAIL);
}

/** Lets another browser, which just proved the password, sign in once the address is confirmed. */
export async function addTicket(row: PendingRegistration): Promise<string> {
  const ticket = newSecret();
  const tickets = [...row.ticketHashes, hash('ticket', ticket)].slice(-MAX_TICKETS);
  await db.update(pendingRegistrations).set({ ticketHashes: tickets }).where(eq(pendingRegistrations.id, row.id));
  return ticket;
}

/** A ticket signs in once. */
export async function removeTicket(rowId: string, ticket: string): Promise<void> {
  await db.update(pendingRegistrations)
    .set({ ticketHashes: sql`${pendingRegistrations.ticketHashes} - ${hash('ticket', ticket)}` })
    .where(eq(pendingRegistrations.id, rowId));
}

/** A resend: a new code and a new link (the earlier links keep working) and a fresh reservation. Null once the
 * attempt was confirmed. */
export async function renewPendingRegistration(id: string): Promise<{ row: PendingRegistration; code: string; linkToken: string } | null> {
  const code = newCode();
  const linkToken = newSecret();
  const [row] = await db.update(pendingRegistrations)
    .set({
      codeHash: hash('code', code), codeAttempts: 0, reservedUntil: new Date(Date.now() + RESERVATION_MS),
      // the newest MAX_LINKS links, appended in one statement so two resends cannot drop each other's
      linkHashes: sql`(select coalesce(jsonb_agg(h order by n), '[]'::jsonb) from (
        select h, n from jsonb_array_elements_text(${pendingRegistrations.linkHashes} || ${JSON.stringify([hash('link', linkToken)])}::jsonb) with ordinality as l(h, n)
        order by n desc limit ${MAX_LINKS}) as kept)`,
    })
    .where(and(eq(pendingRegistrations.id, id), isNull(pendingRegistrations.confirmedAt)))
    .returning();
  return row ? { row, code, linkToken } : null;
}

export type PendingCodeResult = { ok: true } | { ok: false; reason: 'invalid_code' | 'code_expired' | 'too_many_attempts' };

/** Checks a typed code against the attempt, spending one of its tries in the same statement, so two requests
 * cannot share the last one. */
export async function checkPendingCode(row: PendingRegistration, code: string): Promise<PendingCodeResult> {
  if (!isReservationLive(row)) return { ok: false, reason: 'code_expired' };
  const [claimed] = await db.update(pendingRegistrations)
    .set({ codeAttempts: sql`${pendingRegistrations.codeAttempts} + 1` })
    .where(and(eq(pendingRegistrations.id, row.id), isNull(pendingRegistrations.confirmedAt), lt(pendingRegistrations.codeAttempts, config.AUTH_CODE_MAX_ATTEMPTS)))
    .returning({ attempts: pendingRegistrations.codeAttempts, codeHash: pendingRegistrations.codeHash });
  if (!claimed) return { ok: false, reason: 'too_many_attempts' };
  const actual = Buffer.from(hash('code', code));
  const expected = Buffer.from(claimed.codeHash);
  if (actual.length === expected.length && crypto.timingSafeEqual(actual, expected)) return { ok: true };
  return { ok: false, reason: claimed.attempts >= config.AUTH_CODE_MAX_ATTEMPTS ? 'too_many_attempts' : 'invalid_code' };
}

/** What still stands in the way of creating the account: another account took the username or the address
 * since the attempt started (after its reservation lapsed, or an administrator's), or another address holds
 * the username now. */
export async function identityConflict(row: Pick<PendingRegistration, 'username' | 'email'>): Promise<'username_taken' | 'email_taken' | null> {
  if (isReservedUsername(row.username)) return 'username_taken';
  const [byName] = await db.select({ id: users.id }).from(users).where(sql`lower(${users.username}) = ${row.username.toLowerCase()}`).limit(1);
  if (byName) return 'username_taken';
  const [byEmail] = await db.select({ id: users.id }).from(users).where(sql`lower(${users.email}) = ${row.email}`).limit(1);
  if (byEmail) return 'email_taken';
  if ((await reservationsOfUsername(row.username, row.email)).length > 0) return 'username_taken';
  return null;
}

export type ConfirmResult =
  | { ok: true; user: User }
  | { ok: false; reason: 'already_confirmed'; userId: string | null }
  | { ok: false; reason: 'username_taken' | 'email_taken' };

/** Creates the account from a confirmed attempt and drops the address's other attempts. One request wins:
 * a second one (the link opened twice, the code and the link at once) reads as already confirmed. */
export async function confirmPendingRegistration(rowId: string): Promise<ConfirmResult> {
  try {
    return await db.transaction(async (tx): Promise<ConfirmResult> => {
      const [row] = await tx.update(pendingRegistrations).set({ confirmedAt: new Date() })
        .where(and(eq(pendingRegistrations.id, rowId), isNull(pendingRegistrations.confirmedAt)))
        .returning();
      if (!row) {
        const [done] = await tx.select({ userId: pendingRegistrations.userId }).from(pendingRegistrations).where(eq(pendingRegistrations.id, rowId));
        return { ok: false, reason: 'already_confirmed', userId: done?.userId ?? null };
      }
      const [byName] = await tx.select({ id: users.id }).from(users).where(sql`lower(${users.username}) = ${row.username.toLowerCase()}`).limit(1);
      if (byName || isReservedUsername(row.username)) throw new ConflictAbort('username_taken');
      const [byEmail] = await tx.select({ id: users.id }).from(users).where(sql`lower(${users.email}) = ${row.email}`).limit(1);
      if (byEmail) throw new ConflictAbort('email_taken');
      const [user] = await tx.insert(users).values({
        id: crypto.randomUUID(), username: row.username, displayName: row.displayName, email: row.email, passwordHash: row.passwordHash, role: 'user',
      }).returning();
      // the account holds the password now; the row only remembers whose it became
      await tx.update(pendingRegistrations).set({ userId: user!.id, passwordHash: '', codeHash: '' }).where(eq(pendingRegistrations.id, row.id));
      await tx.delete(pendingRegistrations).where(and(eq(pendingRegistrations.email, row.email), isNull(pendingRegistrations.confirmedAt)));
      return { ok: true, user: user! };
    });
  } catch (err) {
    if (err instanceof ConflictAbort) return { ok: false, reason: err.reason };
    // users_username_lower_key or the email index settled a race with another sign-up
    if ((err as { cause?: { code?: string } } | undefined)?.cause?.code === '23505') return { ok: false, reason: 'username_taken' };
    throw err;
  }
}

class ConflictAbort extends Error {
  readonly reason: 'username_taken' | 'email_taken';
  constructor(reason: 'username_taken' | 'email_taken') { super(reason); this.reason = reason; }
}

/** Unconfirmed attempts started within `windowMs`: they count toward the instance's sign-up brake. */
export async function countRecentAttempts(windowMs: number): Promise<number> {
  const [row] = await db.select({ n: sql<number>`count(*)::int` }).from(pendingRegistrations)
    .where(and(isNull(pendingRegistrations.confirmedAt), gt(pendingRegistrations.createdAt, new Date(Date.now() - windowMs))));
  return row?.n ?? 0;
}

/** Forgets attempts whose reservation lapsed RETENTION_MS ago, confirmed or not. Called with the session sweep. */
export async function sweepPendingRegistrations(): Promise<number> {
  const rows = await db.delete(pendingRegistrations)
    .where(lt(pendingRegistrations.reservedUntil, new Date(Date.now() - RETENTION_MS)))
    .returning({ id: pendingRegistrations.id });
  return rows.length;
}
