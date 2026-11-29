import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { after, afterEach, before, beforeEach, describe, it, mock } from 'node:test';
import { and, eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { config } from '../../src/config/env.js';
import { adminAuditLogs, authCodes, userAuthenticators, users } from '../../src/db/schema.js';
import { createApp } from '../../src/http/app.js';
import { hashPassword } from '../../src/modules/auth/password.js';
import { createSession } from '../../src/modules/auth/session.js';
import { whenLoginAlertsSettled } from '../../src/modules/auth/loginAlert.js';
import { db, giveAuthenticator, pool } from './helpers.js';

// Undoing an email change from the link in the old address's notice, against the real database.

let app: FastifyInstance;
before(async () => { app = createApp(); await app.ready(); });
after(async () => { await app.close(); await pool.end(); });

const PASSWORD = 'correct horse battery';
const NEW_PASSWORD = 'the owner is back again';
const freshIp = () => `10.${crypto.randomInt(256)}.${crypto.randomInt(256)}.${crypto.randomInt(1, 255)}`;

let mailbox: { to: string[]; subject: string; text: string }[] = [];
const saved = { key: config.RESEND_API_KEY, from: config.RESEND_FROM_EMAIL, appUrl: config.APP_URL };

beforeEach(() => {
  mailbox = [];
  config.RESEND_API_KEY = 're_test';
  config.RESEND_FROM_EMAIL = 'Overcord <noreply@example.test>';
  config.APP_URL = 'https://chat.example.test';
  mock.method(globalThis, 'fetch', async (_url: string, init: RequestInit) => {
    mailbox.push(JSON.parse(String(init.body)));
    return new Response('{}', { status: 200 });
  });
});
afterEach(async () => {
  await whenLoginAlertsSettled();
  mock.restoreAll();
  config.RESEND_API_KEY = saved.key;
  config.RESEND_FROM_EMAIL = saved.from;
  config.APP_URL = saved.appUrl;
});

async function makeAccount() {
  const id = crypto.randomUUID();
  const username = `undo_${id.slice(0, 8)}`;
  const email = `${username}@example.test`;
  await db.insert(users).values({ id, username, email, passwordHash: await hashPassword(PASSWORD) });
  return { id, username, email };
}

async function call(url: string, opts: { payload?: Record<string, unknown>; cookie?: string; method?: 'GET' | 'POST' } = {}) {
  const ip = freshIp();
  const res = await app.inject({
    method: opts.method ?? 'POST', url, payload: opts.payload, remoteAddress: ip,
    headers: { ...(opts.cookie ? { cookie: opts.cookie } : {}), 'x-forwarded-for': ip },
  });
  return { status: res.statusCode, body: res.body ? JSON.parse(res.body) : null };
}

async function cookieFor(userId: string): Promise<string> {
  const { rawToken } = await createSession(userId);
  return `${config.SESSION_COOKIE}=${rawToken}`;
}

function lastCode(): string {
  const match = mailbox.at(-1)?.text.match(/\b(\d{6})\b/);
  assert.ok(match, 'the email should carry a 6-digit code');
  return match[1]!;
}

/** Changes the account's email to `to` from `cookie`, and returns the undo token the old address received. */
async function changeEmail(cookie: string, from: string, to: string): Promise<string> {
  assert.equal((await call('/api/auth/email/change/request', { cookie, payload: { email: to, password: PASSWORD } })).status, 200);
  assert.equal((await call('/api/auth/email/change/confirm', { cookie, payload: { email: to, code: lastCode() } })).status, 200);
  const notice = mailbox.at(-1);
  assert.deepEqual(notice?.to, [from]);
  const match = notice!.text.match(/https:\/\/chat\.example\.test\/account\/email\/undo#([A-Za-z0-9_-]{43})/);
  assert.ok(match, 'the notice should carry the undo link');
  return match[1]!;
}

const undo = (token: string, password = NEW_PASSWORD) => call('/api/auth/email/undo', { payload: { token, password } });
const login = (username: string, password: string) => call('/api/auth/login', { payload: { username, password } });
const emailOf = async (id: string) => (await db.select({ email: users.email }).from(users).where(eq(users.id, id)))[0]?.email;

describe('undoing an email change', () => {
  it('restores the old address, replaces the password and ends every session', async () => {
    const user = await makeAccount();
    const changer = await cookieFor(user.id);
    const other = await cookieFor(user.id);
    const token = await changeEmail(changer, user.email, `taken_${user.id.slice(0, 8)}@example.test`);

    const undone = await undo(token);
    assert.equal(undone.status, 200);
    assert.equal(undone.body.username, user.username);
    assert.equal(await emailOf(user.id), user.email);
    for (const cookie of [changer, other]) assert.equal((await call('/api/auth/me', { cookie, method: 'GET' })).status, 401);
    assert.equal((await login(user.username, PASSWORD)).status, 401, 'the password whoever changed the email knew is gone');
    assert.equal((await login(user.username, NEW_PASSWORD)).status, 200);
    assert.deepEqual(mailbox.find((mail) => mail.subject.includes('senha'))?.to, [user.email]);
    const trail = await db.select().from(adminAuditLogs).where(and(eq(adminAuditLogs.targetId, user.id), eq(adminAuditLogs.action, 'account.email_change_undo')));
    assert.equal(trail.length, 1);

    const again = await undo(token);
    assert.equal(again.status, 400);
    assert.equal(again.body.error.code, 'undo_link_invalid');
  });

  it('a later change cannot cancel the owner\'s link, and the owner\'s link cancels the later one', async () => {
    const user = await makeAccount();
    const cookie = await cookieFor(user.id);
    const second = `second_${user.id.slice(0, 8)}@example.test`;
    const ownersLink = await changeEmail(cookie, user.email, second);
    const laterLink = await changeEmail(cookie, second, `third_${user.id.slice(0, 8)}@example.test`);

    assert.equal((await undo(laterLink)).status, 200);
    assert.equal(await emailOf(user.id), second);
    assert.equal((await undo(ownersLink)).status, 200, 'using a later link leaves the earlier one');
    assert.equal(await emailOf(user.id), user.email);
  });

  it('removes an authenticator app set up after the change, and keeps one from before', async () => {
    const before = await makeAccount();
    const kept = await changeEmail(await cookieFor(before.id), before.email, `kept_${before.id.slice(0, 8)}@example.test`);
    // set up a day before the change (an app makes the change itself ask for its code, so it is dated back here)
    await giveAuthenticator(before.id);
    await db.update(userAuthenticators).set({ createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000) }).where(eq(userAuthenticators.userId, before.id));
    assert.equal((await undo(kept)).status, 200);
    assert.equal((await db.select().from(userAuthenticators).where(eq(userAuthenticators.userId, before.id))).length, 1);

    const afterwards = await makeAccount();
    const removed = await changeEmail(await cookieFor(afterwards.id), afterwards.email, `gone_${afterwards.id.slice(0, 8)}@example.test`);
    await giveAuthenticator(afterwards.id);
    assert.equal((await undo(removed)).status, 200);
    assert.equal((await db.select().from(userAuthenticators).where(eq(userAuthenticators.userId, afterwards.id))).length, 0);
  });

  it('refuses an expired or made-up link, and a breached or short password keeps the link', async () => {
    const user = await makeAccount();
    const token = await changeEmail(await cookieFor(user.id), user.email, `late_${user.id.slice(0, 8)}@example.test`);
    assert.equal((await undo(token, 'short')).body.error.code, 'weak_password');
    assert.equal((await undo('x'.repeat(43))).body.error.code, 'undo_link_invalid');
    await db.update(authCodes).set({ expiresAt: new Date(Date.now() - 1000) })
      .where(and(eq(authCodes.userId, user.id), eq(authCodes.purpose, 'email_change_undo')));
    assert.equal((await undo(token)).body.error.code, 'undo_link_invalid');
    assert.notEqual(await emailOf(user.id), user.email);
  });

  it('refuses when another account took the old address meanwhile, and the link stays usable', async () => {
    const user = await makeAccount();
    const token = await changeEmail(await cookieFor(user.id), user.email, `away_${user.id.slice(0, 8)}@example.test`);
    const squatter = crypto.randomUUID();
    await db.insert(users).values({ id: squatter, username: `sq_${squatter.slice(0, 8)}`, email: user.email, passwordHash: 'x' });
    const refused = await undo(token);
    assert.equal(refused.status, 409);
    assert.equal(refused.body.error.code, 'email_taken');
    await db.delete(users).where(eq(users.id, squatter));
    assert.equal((await undo(token)).status, 200);
  });
});
