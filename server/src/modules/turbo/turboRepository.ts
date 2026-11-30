import { and, desc, eq, gt, isNull, lte, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { db } from '../../db/client.js';
import { turboGrants, users } from '../../db/schema.js';
import { setAccountTurboUntil, sendToUser } from '../presence/participants.js';
import { invalidateSessionsForUser } from '../auth/session.js';
import type { Tx } from '../users/userPairLock.js';
import { coverageEnd, coverageStart, nextGrantStart, type TurboPeriod } from './turboCoverage.js';

// Whether an account has Turbo is read on every send, upload and call action that Turbo changes, so the
// account's live grants are kept in memory. The server runs as one instance (DEVELOPMENT.md#single-
// instance-assumption), so a grant or revoke here is the only writer, and turboChanged() drops the entry.
// The expiry still makes the cache safe if a write ever skips that: entries are re-read after a while.

const CACHE_TTL_MS = 5 * 60 * 1000;

interface CacheEntry { periods: TurboPeriod[]; expiresAtMs: number }

const cache = new Map<string, CacheEntry>();
// bumped by every change, so a read that started before it never stores what it read
let generation = 0;

type TurboSource = 'admin' | 'payment';

/** The account's grants that are neither revoked nor over, the only ones coverage can reach. */
async function livePeriods(executor: Tx | typeof db, userId: string, now: Date): Promise<TurboPeriod[]> {
  return executor.select({ startsAt: turboGrants.startsAt, endsAt: turboGrants.endsAt }).from(turboGrants)
    .where(and(eq(turboGrants.userId, userId), isNull(turboGrants.revokedAt), gt(turboGrants.endsAt, now)));
}

async function cachedPeriods(userId: string, now: Date): Promise<TurboPeriod[]> {
  const entry = cache.get(userId);
  if (entry && entry.expiresAtMs > now.getTime()) return entry.periods;
  const started = generation;
  const periods = await livePeriods(db, userId, now);
  if (started === generation) cache.set(userId, { periods, expiresAtMs: now.getTime() + CACHE_TTL_MS });
  return periods;
}

/** When the account's Turbo ends, or null when it has none right now. The only source of truth for
 * every limit Turbo lifts: never take this from the client. */
export async function turboUntil(userId: string, now = new Date()): Promise<Date | null> {
  return coverageEnd(await cachedPeriods(userId, now), now);
}

/** Since when the account's current Turbo has lasted, or null without it: what its profile badge shows.
 * Read from every grant that has started, not the cached live ones: an earlier grant of the same stretch
 * may already be over. Only accounts with Turbo get this far. */
export async function turboSince(userId: string, now = new Date()): Promise<Date | null> {
  if (!(await hasTurbo(userId, now))) return null;
  const started = await db.select({ startsAt: turboGrants.startsAt, endsAt: turboGrants.endsAt }).from(turboGrants)
    .where(and(eq(turboGrants.userId, userId), isNull(turboGrants.revokedAt), lte(turboGrants.startsAt, now)));
  return coverageStart(started, now);
}

export async function hasTurbo(userId: string, now = new Date()): Promise<boolean> {
  return (await turboUntil(userId, now)) !== null;
}

/** What `welcome.turbo` and `my-turbo` carry. */
export function turboPayload(until: Date | null): { until: string | null } {
  return { until: until ? until.toISOString() : null };
}

/** Serializes the account's grant writes, so two grants at once both stack instead of overlapping. */
async function lockAccountTurbo(tx: Tx, userId: string): Promise<void> {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`turbo:${userId}`}))`);
}

export interface TurboGrantInput {
  userId: string;
  /** how long it adds after the account's current Turbo, or the moment it should run until */
  period: { durationMs: number } | { endsAt: Date };
  source: TurboSource;
  grantedBy: string | null;
  reason: string;
  /** the payment provider's id for this purchase; a second grant with the same one is refused */
  externalRef?: string;
}

export type TurboGrantResult = { id: string; startsAt: Date; endsAt: Date } | 'duplicate' | 'ends_before_start';

/** Adds Turbo after what the account already holds: `durationMs` more, or up to `endsAt` (refused when
 * the current Turbo already runs past it). Runs in the caller's transaction, which records the audit
 * entry; call turboChanged() once it commits. */
export async function grantTurbo(tx: Tx, input: TurboGrantInput, now = new Date()): Promise<TurboGrantResult> {
  if ('durationMs' in input.period && (!Number.isSafeInteger(input.period.durationMs) || input.period.durationMs <= 0)) {
    throw new RangeError('Turbo grant needs a positive duration');
  }
  await lockAccountTurbo(tx, input.userId);
  const startsAt = nextGrantStart(await livePeriods(tx, input.userId, now), now);
  const endsAt = 'endsAt' in input.period ? input.period.endsAt : new Date(startsAt.getTime() + input.period.durationMs);
  if (endsAt.getTime() <= startsAt.getTime()) return 'ends_before_start';
  const rows = await tx.insert(turboGrants).values({
    userId: input.userId, source: input.source, startsAt, endsAt,
    grantedBy: input.grantedBy, reason: input.reason, externalRef: input.externalRef ?? null,
  }).onConflictDoNothing().returning({ id: turboGrants.id });
  const row = rows[0];
  return row ? { id: row.id, startsAt, endsAt } : 'duplicate';
}

/** Ends the account's Turbo now: every grant still running or yet to start is revoked, so no later
 * grant is left waiting after a gap. Returns how many grants it revoked. Call turboChanged() after commit. */
export async function revokeTurbo(tx: Tx, userId: string, now = new Date()): Promise<number> {
  await lockAccountTurbo(tx, userId);
  const rows = await tx.update(turboGrants).set({ revokedAt: now })
    .where(and(eq(turboGrants.userId, userId), isNull(turboGrants.revokedAt), gt(turboGrants.endsAt, now)))
    .returning({ id: turboGrants.id });
  return rows.length;
}

/** Where a grant stands on the server's clock when it was read. */
type TurboGrantState = 'active' | 'scheduled' | 'ended' | 'revoked';

/** One grant as the administration site lists it. */
export interface TurboGrantRow {
  id: string; source: TurboSource; state: TurboGrantState; startsAt: string; endsAt: string; revokedAt: string | null;
  grantedBy: string | null; grantedByUsername: string | null; reason: string; createdAt: string;
}

function grantState(grant: { startsAt: Date; endsAt: Date; revokedAt: Date | null }, now: Date): TurboGrantState {
  if (grant.revokedAt) return 'revoked';
  if (grant.endsAt.getTime() <= now.getTime()) return 'ended';
  return grant.startsAt.getTime() > now.getTime() ? 'scheduled' : 'active';
}

/** The account's grants, newest first: its Turbo history, each with where it stands now. */
export async function listTurboGrants(userId: string, limit = 50, now = new Date()): Promise<TurboGrantRow[]> {
  const grantor = alias(users, 'grantor');
  const rows = await db.select({ grant: turboGrants, grantedByUsername: grantor.username }).from(turboGrants)
    .leftJoin(grantor, eq(grantor.id, turboGrants.grantedBy))
    .where(eq(turboGrants.userId, userId)).orderBy(desc(turboGrants.createdAt), desc(turboGrants.startsAt)).limit(limit);
  return rows.map(({ grant, grantedByUsername }) => ({
    id: grant.id, source: grant.source, state: grantState(grant, now), startsAt: grant.startsAt.toISOString(), endsAt: grant.endsAt.toISOString(),
    revokedAt: grant.revokedAt ? grant.revokedAt.toISOString() : null, grantedBy: grant.grantedBy, grantedByUsername,
    reason: grant.reason, createdAt: grant.createdAt.toISOString(),
  }));
}

/** Copies when the account's Turbo ends to its row (users.turbo_until, what a profile read from a row
 * shows its style by) and to its live connections. */
export async function publishTurboUntil(userId: string, until: Date | null): Promise<void> {
  await db.update(users).set({ turboUntil: until }).where(eq(users.id, userId));
  invalidateSessionsForUser(userId);
  setAccountTurboUntil(userId, until);
}

/** After a grant or revoke commits: forgets the cached grants and tells every tab of the account. */
export async function turboChanged(userId: string): Promise<void> {
  generation += 1;
  cache.delete(userId);
  const until = await turboUntil(userId);
  await publishTurboUntil(userId, until);
  sendToUser(userId, { t: 'my-turbo', ...turboPayload(until) });
}
