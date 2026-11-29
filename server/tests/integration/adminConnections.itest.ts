import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { after, before, describe, it } from 'node:test';
import { and, eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { config } from '../../src/config/env.js';
import { adminAuditLogs, externalApiUsage, profileConnections, profileWallWidgets, users } from '../../src/db/schema.js';
import { createApp } from '../../src/http/app.js';
import { meterExternalRequest } from '../../src/integrations/externalUsage.js';
import { createSession } from '../../src/modules/auth/session.js';
import { mutateConnection } from '../../src/modules/connections/connections.js';
import { flushExternalUsage } from '../../src/modules/connections/externalUsageStore.js';
import { retentionTargets } from '../../src/modules/retention/retentionTargets.js';
import type { ConnectionSnapshot } from '../../src/modules/connections/types.js';
import { adminHeaders, db, makeAdminSession, makeUser, pool } from './helpers.js';

let app: FastifyInstance;
before(async () => { app = createApp(); await app.ready(); });
after(async () => { await app.close(); await pool.end(); });

const asAdmin = async (token: string, method: 'GET' | 'POST' | 'DELETE', url: string, payload?: object) => {
  const res = await app.inject({ method, url, payload, headers: adminHeaders(token) });
  return { status: res.statusCode, body: res.body ? JSON.parse(res.body) : null };
};

const githubSnapshot: ConnectionSnapshot = { widgets: {
  'github-profile': { kind: 'github-profile', login: 'octo', name: 'Octo', avatarUrl: 'https://avatars.githubusercontent.com/u/1', repositories: 1, followers: 2, following: 3 },
} };

/** An account with a synced GitHub connection on its Wall and a link hidden from the profile. */
async function connectedAccount() {
  const user = await makeUser('ac');
  await db.update(users).set({ bio: 'bio de teste', banner: '/uploads/banner.png' }).where(eq(users.id, user.id));
  await mutateConnection(user.id, 'create', { provider: 'url', value: 'https://hidden.example', showOnProfile: false });
  const [github] = await db.insert(profileConnections).values({
    id: crypto.randomUUID(), userId: user.id, provider: 'github', value: 'octo', url: 'https://github.com/octo', position: 5,
    snapshot: githubSnapshot, syncedAt: new Date(), nextSyncAt: new Date('2100-01-01'), syncError: 'rate_limited', attempts: 2,
  }).returning();
  await db.insert(profileWallWidgets).values({ id: crypto.randomUUID(), userId: user.id, connectionId: github!.id, type: 'github-profile', position: 0 });
  return { user, githubId: github!.id };
}

describe('admin connections (real Postgres)', () => {
  it('previews the profile as a visitor sees it and lists every connection, hidden ones included', async () => {
    const admin = await makeUser('ac', 'admin');
    const token = await makeAdminSession(admin.id);
    const { user, githubId } = await connectedAccount();

    const reply = await asAdmin(token, 'GET', `/api/admin/users/${user.id}/profile`);
    assert.equal(reply.status, 200);
    assert.equal(reply.body.profile.bio, 'bio de teste');
    assert.equal(reply.body.profile.banner, '/uploads/banner.png');
    assert.deepEqual(reply.body.profile.profileLinks, [], 'the hidden link is not on the public profile');
    assert.deepEqual(reply.body.wall.widgets.map((widget: { type: string }) => widget.type), ['github-profile']);
    const github = reply.body.connections.find((row: { id: string }) => row.id === githubId);
    assert.equal(github.status, 'error');
    assert.equal(github.syncError, 'rate_limited');
    assert.ok(github.snapshotBytes > 0);
    assert.deepEqual(github.widgets, ['github-profile']);
    assert.deepEqual(github.onWall, ['github-profile']);
    assert.equal(reply.body.connections.find((row: { provider: string }) => row.provider === 'url').showOnProfile, false);

    const missing = await asAdmin(token, 'GET', `/api/admin/users/${crypto.randomUUID()}/profile`);
    assert.equal(missing.status, 404);
  });

  it('resyncs and removes a connection with a reason, each in the audit trail', async () => {
    const admin = await makeUser('ac', 'admin');
    const token = await makeAdminSession(admin.id);
    const { user, githubId } = await connectedAccount();

    assert.equal((await asAdmin(token, 'POST', `/api/admin/users/${user.id}/connections/${githubId}/resync`, {})).status, 400, 'a reason is required');
    const resync = await asAdmin(token, 'POST', `/api/admin/users/${user.id}/connections/${githubId}/resync`, { reason: 'dados velhos' });
    assert.equal(resync.status, 200);
    const [row] = await db.select().from(profileConnections).where(eq(profileConnections.id, githubId));
    assert.ok(row!.nextSyncAt.getTime() <= Date.now() + 1000);
    assert.equal(row!.attempts, 0);

    const link = (await db.select().from(profileConnections).where(and(eq(profileConnections.userId, user.id), eq(profileConnections.provider, 'url'))))[0]!;
    assert.equal((await asAdmin(token, 'POST', `/api/admin/users/${user.id}/connections/${link.id}/resync`, { reason: 'um link' })).status, 400, 'a plain link is never synced');

    const removed = await asAdmin(token, 'DELETE', `/api/admin/users/${user.id}/connections/${githubId}`, { reason: 'perfil falso' });
    assert.equal(removed.status, 200);
    assert.equal((await db.select().from(profileConnections).where(eq(profileConnections.id, githubId))).length, 0);
    assert.equal((await db.select().from(profileWallWidgets).where(eq(profileWallWidgets.userId, user.id))).length, 0, 'its Wall widget goes with it');
    assert.equal((await asAdmin(token, 'DELETE', `/api/admin/users/${user.id}/connections/${githubId}`, { reason: 'de novo' })).status, 404);

    const trail = await db.select().from(adminAuditLogs).where(eq(adminAuditLogs.targetId, user.id));
    assert.deepEqual(trail.map((entry) => entry.action).sort(), ['user.remove_connection', 'user.resync_connection']);
    assert.ok(trail.every((entry) => entry.actorId === admin.id));
  });

  it('sums the metered calls by day and service, and counts the connections per provider', async () => {
    const admin = await makeUser('ac', 'admin');
    const token = await makeAdminSession(admin.id);
    await connectedAccount();
    await db.delete(externalApiUsage);
    meterExternalRequest('https://api.github.com/users/octo', 'api', 'ok', 300);
    meterExternalRequest('https://api.github.com/users/octo', 'api', 'rate_limited');
    meterExternalRequest('https://avatars.githubusercontent.com/u/1', 'media', 'ok', 4096);
    await flushExternalUsage();
    // a second flush of the same hour adds to the row instead of replacing it
    meterExternalRequest('https://api.github.com/users/octo', 'api', 'ok', 100);
    await flushExternalUsage();

    const reply = await asAdmin(token, 'GET', '/api/admin/connections');
    assert.equal(reply.status, 200);
    const api = reply.body.usage.lastDay.find((row: { service: string; purpose: string }) => row.service === 'github' && row.purpose === 'api');
    assert.deepEqual([api.requests, api.failures, api.rateLimited, api.bytes], [3, 1, 1, 400]);
    const today = reply.body.usage.rows.filter((row: { day: string }) => row.day === reply.body.usage.days.at(-1));
    assert.equal(today.find((row: { purpose: string }) => row.purpose === 'media').bytes, 4096);
    const github = reply.body.providers.find((row: { provider: string }) => row.provider === 'github');
    assert.ok(github.total >= 1 && github.failing >= 1);
    assert.ok(github.errors.some((error: { code: string }) => error.code === 'rate_limited'));
    assert.ok(reply.body.failing.some((row: { provider: string }) => row.provider === 'github'));
  });

  it('expires usage rows past their retention', async () => {
    await db.delete(externalApiUsage);
    await db.insert(externalApiUsage).values([
      { hour: new Date('2020-01-01T00:00:00Z'), service: 'steam', purpose: 'api', requests: 1 },
      { hour: new Date(), service: 'steam', purpose: 'api', requests: 1 },
    ]);
    const target = retentionTargets().find((item) => item.key === 'external_api_usage')!;
    assert.equal(await target.deleteBatch(new Date('2021-01-01'), 100), 1);
    assert.equal((await db.select().from(externalApiUsage)).length, 1);
  });

  it('serves the media proxy on the admin site only to an admin session', async () => {
    const admin = await makeUser('ac', 'admin');
    const token = await makeAdminSession(admin.id);
    const member = await makeUser('ac');
    const url = '/api/admin/media-proxy/igdb/cover_big/co1abc';
    const appSession = `${config.SESSION_COOKIE}=${(await createSession(member.id)).rawToken}`;
    assert.equal((await app.inject({ method: 'GET', url, headers: { ...adminHeaders(), cookie: appSession } })).statusCode, 401);
    // admitted: whatever the upstream answers, it is not the session check
    assert.notEqual((await app.inject({ method: 'GET', url: `${url}?width=7`, headers: adminHeaders(token) })).statusCode, 401);
  });
});
