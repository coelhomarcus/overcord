import assert from 'node:assert/strict';
import { after, describe, it } from 'node:test';
import { eq } from 'drizzle-orm';
import { adminAuditLogs, turboGrants } from '../../src/db/schema.js';
import { getAdminUser, setUserTurbo } from '../../src/modules/admin/adminUsers.js';
import { grantTurbo, hasTurbo, revokeTurbo, turboChanged, turboUntil } from '../../src/modules/turbo/turboRepository.js';
import { db, makeUser, pool } from './helpers.js';

after(() => pool.end());

const DAY_MS = 24 * 60 * 60 * 1000;

async function grant(userId: string, days: number, now: Date, externalRef?: string) {
  const result = await db.transaction((tx) => grantTurbo(tx, { userId, period: { durationMs: days * DAY_MS }, source: 'admin', grantedBy: null, reason: 'teste', externalRef }, now));
  await turboChanged(userId);
  return result;
}

describe('Turbo grants (real Postgres)', () => {
  it('an account without grants has no Turbo', async () => {
    const user = await makeUser('turbonone');
    assert.equal(await turboUntil(user.id), null);
    assert.equal(await hasTurbo(user.id), false);
  });

  it('a second grant starts where the first ends, so the time adds up', async () => {
    const user = await makeUser('turbostack');
    const now = new Date();
    const first = await grant(user.id, 1, now);
    const second = await grant(user.id, 7, now);
    assert.ok(typeof first === 'object' && typeof second === 'object');
    assert.equal(second.startsAt.getTime(), first.endsAt.getTime());
    assert.equal((await turboUntil(user.id, now))?.getTime(), now.getTime() + 8 * DAY_MS);
    assert.equal(await hasTurbo(user.id, now), true);
    // past the end, nothing has to run for it to be over
    assert.equal(await turboUntil(user.id, new Date(now.getTime() + 8 * DAY_MS)), null);
  });

  it('two grants at once both count', async () => {
    const user = await makeUser('turborace');
    const now = new Date();
    await Promise.all([grant(user.id, 1, now), grant(user.id, 1, now)]);
    assert.equal((await turboUntil(user.id, now))?.getTime(), now.getTime() + 2 * DAY_MS);
  });

  it('revoking ends the Turbo now, including time not started yet, and keeps the history', async () => {
    const user = await makeUser('turborevoke');
    const now = new Date();
    await grant(user.id, 1, now);
    await grant(user.id, 30, now);
    assert.equal(await db.transaction((tx) => revokeTurbo(tx, user.id)), 2);
    await turboChanged(user.id);
    assert.equal(await turboUntil(user.id), null);
    const rows = await db.select().from(turboGrants).where(eq(turboGrants.userId, user.id));
    assert.equal(rows.length, 2);
    assert.ok(rows.every((row) => row.revokedAt !== null));
  });

  it('the same payment never grants twice', async () => {
    const user = await makeUser('turboref');
    const now = new Date();
    const ref = `mp-${user.id}`;
    assert.notEqual(await grant(user.id, 30, now, ref), 'duplicate');
    assert.equal(await grant(user.id, 30, now, ref), 'duplicate');
    assert.equal((await turboUntil(user.id, now))?.getTime(), now.getTime() + 30 * DAY_MS);
  });

  it('refuses a grant without a positive duration', async () => {
    const user = await makeUser('turbozero');
    await assert.rejects(db.transaction((tx) => grantTurbo(tx, { userId: user.id, period: { durationMs: 0 }, source: 'admin', grantedBy: null, reason: '' })), RangeError);
  });
});

describe('Turbo from the administration site (real Postgres)', () => {
  const ctx = (actor: { id: string; username: string }) => ({ actor, reason: 'apoiou o projeto', requestId: 'itest' });

  it('an admin grants and removes Turbo, each with its trail and in the account details', async () => {
    const admin = await makeUser('turboadm', 'admin');
    const target = await makeUser('turbotarget');
    assert.deepEqual(await setUserTurbo(ctx(admin), target.id, { durationMs: DAY_MS }), { code: 'ok' });
    assert.deepEqual(await setUserTurbo(ctx(admin), target.id, { durationMs: 7 * DAY_MS }), { code: 'ok' });
    const until = await turboUntil(target.id);
    assert.ok(until && Math.abs(until.getTime() - (Date.now() + 8 * DAY_MS)) < 60_000);

    const details = await getAdminUser(target.id);
    assert.equal(details?.turbo.until, until.toISOString());
    // newest first: the week waits for the day to end
    assert.deepEqual(details?.turbo.grants.map((row) => [row.state, row.source, row.grantedByUsername, row.reason]), [
      ['scheduled', 'admin', admin.username, 'apoiou o projeto'], ['active', 'admin', admin.username, 'apoiou o projeto'],
    ]);

    // a date the current Turbo already runs past adds nothing
    assert.deepEqual(await setUserTurbo(ctx(admin), target.id, { endsAt: new Date(Date.now() + 2 * DAY_MS) }), { code: 'turbo_ends_before' });

    assert.deepEqual(await setUserTurbo(ctx(admin), target.id, null), { code: 'ok' });
    assert.deepEqual(await setUserTurbo(ctx(admin), target.id, null), { code: 'turbo_not_held' });
    assert.equal(await hasTurbo(target.id), false);

    const trail = await db.select({ action: adminAuditLogs.action, detail: adminAuditLogs.detail }).from(adminAuditLogs).where(eq(adminAuditLogs.targetId, target.id));
    assert.deepEqual(trail.map((entry) => entry.action).sort(), ['user.grant_turbo', 'user.grant_turbo', 'user.revoke_turbo']);
    assert.ok(trail.some((entry) => entry.action === 'user.revoke_turbo' && entry.detail.grants === 2));
  });

  it('refuses an actor who is no longer an admin and an account that does not exist', async () => {
    const former = await makeUser('turboformer');
    const target = await makeUser('turbotgt2');
    const admin = await makeUser('turboadm2', 'admin');
    assert.deepEqual(await setUserTurbo(ctx(former), target.id, { durationMs: DAY_MS }), { code: 'forbidden' });
    assert.deepEqual(await setUserTurbo(ctx(admin), 'missing-account', { durationMs: DAY_MS }), { code: 'not_found' });
    assert.equal(await hasTurbo(target.id), false);
  });
});
