import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { after, afterEach, before, beforeEach, describe, it, mock } from 'node:test';
import { eq, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { config } from '../../src/config/env.js';
import { pendingRegistrations, rateLimitWindows, users } from '../../src/db/schema.js';
import { createApp } from '../../src/http/app.js';
import { hashPassword } from '../../src/modules/auth/password.js';
import { sweepPendingRegistrations } from '../../src/modules/auth/pendingRegistrations.js';
import { whenLoginAlertsSettled } from '../../src/modules/auth/loginAlert.js';
import { db, pool } from './helpers.js';

// Sign-ups that wait for their email (EMAIL_CONFIRMATION_REQUIRED), against the real database: the account only
// exists once the code or the link comes back, and no mistake along the way (a lost or failed email, an expired
// code, a typo in the address, a second try) locks the person out.

let app: FastifyInstance;
before(async () => { app = createApp(); await app.ready(); });
after(async () => { await app.close(); await pool.end(); });

const PASSWORD = 'correct horse battery';
const INVITE = 'invite-code';
const freshIp = () => `10.${crypto.randomInt(256)}.${crypto.randomInt(256)}.${crypto.randomInt(1, 255)}`;
const uniqueName = (prefix = 'sig') => `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
const keyHash = (key: string) => crypto.createHash('sha256').update(key).digest('hex');

let mailbox: { to: string[]; subject: string; text: string }[] = [];
/** What the mail provider answers: 200, or a failure to see the sign-up survive it. */
let mailStatus = 200;
const saved = {
  key: config.RESEND_API_KEY, from: config.RESEND_FROM_EMAIL, appUrl: config.APP_URL, code: config.REGISTRATION_CODE,
  max: config.MAX_NEW_ACCOUNTS_PER_HOUR, perIp: config.REGISTRATIONS_PER_IP_PER_HOUR, required: config.EMAIL_CONFIRMATION_REQUIRED,
};

beforeEach(() => {
  mailbox = [];
  mailStatus = 200;
  config.RESEND_API_KEY = 're_test';
  config.RESEND_FROM_EMAIL = 'Overcord <noreply@example.test>';
  config.APP_URL = 'https://chat.example.test';
  config.REGISTRATION_CODE = INVITE;
  config.MAX_NEW_ACCOUNTS_PER_HOUR = 100_000;
  config.REGISTRATIONS_PER_IP_PER_HOUR = 100_000;
  config.EMAIL_CONFIRMATION_REQUIRED = true;
  mock.method(globalThis, 'fetch', async (_url: string, init: RequestInit) => {
    if (mailStatus !== 200) return new Response('provider down', { status: mailStatus });
    mailbox.push(JSON.parse(String(init.body)));
    return new Response('{}', { status: 200 });
  });
});
afterEach(async () => {
  await whenLoginAlertsSettled();
  mock.restoreAll();
  Object.assign(config, {
    RESEND_API_KEY: saved.key, RESEND_FROM_EMAIL: saved.from, APP_URL: saved.appUrl, REGISTRATION_CODE: saved.code,
    MAX_NEW_ACCOUNTS_PER_HOUR: saved.max, REGISTRATIONS_PER_IP_PER_HOUR: saved.perIp, EMAIL_CONFIRMATION_REQUIRED: saved.required,
  });
});

/** One browser: its cookies (session, device, sign-up ticket) and its address. */
class Browser {
  readonly ip = freshIp();
  readonly jar = new Map<string, string>();

  async call(method: 'GET' | 'POST', url: string, payload?: Record<string, unknown>) {
    const cookie = [...this.jar].map(([name, value]) => `${name}=${value}`).join('; ');
    const res = await app.inject({ method, url, payload, remoteAddress: this.ip, headers: { 'x-forwarded-for': this.ip, ...(cookie ? { cookie } : {}) } });
    const header = res.headers['set-cookie'];
    for (const line of (Array.isArray(header) ? header : header ? [header] : [])) {
      const [pair] = line.split(';');
      const [name, value] = pair!.split('=') as [string, string];
      if (/Max-Age=0/.test(line)) this.jar.delete(name); else this.jar.set(name, value);
    }
    return { status: res.statusCode, body: res.body ? JSON.parse(res.body) : null, setCookie: header };
  }

  has(name: string) { return [...this.jar.keys()].some((key) => key === name || key === `__Host-${name}`); }
  register(fields: { username: string; email: string; password?: string }) {
    const password = fields.password ?? PASSWORD;
    return this.call('POST', '/api/auth/register', { username: fields.username, email: fields.email, password, confirmPassword: password, code: INVITE });
  }
  status() { return this.call('POST', '/api/auth/register/status', {}); }
  confirm(proof: { code: string } | { token: string }) { return this.call('POST', '/api/auth/register/confirm', proof); }
  resend(token?: string) { return this.call('POST', '/api/auth/register/resend', token ? { token } : {}); }
  login(username: string, password = PASSWORD) { return this.call('POST', '/api/auth/login', { username, password }); }
  me() { return this.call('GET', '/api/auth/me'); }
}

function lastMailTo(email: string) {
  const mail = mailbox.filter((m) => m.to.includes(email)).at(-1);
  assert.ok(mail, `an email should have gone to ${email}`);
  const code = mail.text.match(/\b(\d{6})\b/)?.[1];
  const token = mail.text.match(/\/register\/confirm#([A-Za-z0-9_-]{43})/)?.[1];
  assert.ok(code && token, 'the email should carry a code and a link');
  return { code, token, mail };
}

const wrongCode = (right: string) => (right === '000000' ? '111111' : '000000');
const accountOf = async (username: string) => (await db.select().from(users).where(sql`lower(${users.username}) = ${username.toLowerCase()}`))[0];
const attemptsOf = (email: string) => db.select().from(pendingRegistrations).where(eq(pendingRegistrations.email, email));
const lapse = (email: string) => db.update(pendingRegistrations).set({ reservedUntil: new Date(Date.now() - 1000) }).where(eq(pendingRegistrations.email, email));
/** Lets the next resend of `email`'s attempts through the 30-second pause between two of them. */
async function skipResendPause(email: string) {
  for (const row of await attemptsOf(email)) await db.delete(rateLimitWindows).where(eq(rateLimitWindows.key, keyHash(`signup-resend:${row.id}`)));
}

describe('sign-up without email confirmation', () => {
  it('creates the account at once while EMAIL_CONFIRMATION_REQUIRED is off', async () => {
    config.EMAIL_CONFIRMATION_REQUIRED = false;
    const browser = new Browser();
    const username = uniqueName();
    const res = await browser.register({ username, email: `${username}@example.test` });
    assert.equal(res.status, 201);
    assert.equal(res.body.user.username, username);
    assert.equal(mailbox.length, 0);
    assert.equal((await browser.me()).status, 200);
  });

  it('creates the account at once when email delivery is not configured, rather than wait for an email that cannot go out', async () => {
    config.RESEND_API_KEY = '';
    const browser = new Browser();
    const username = uniqueName();
    const res = await browser.register({ username, email: `${username}@example.test` });
    assert.equal(res.status, 201);
    assert.equal((await browser.me()).status, 200);
  });
});

describe('sign-up that waits for its email', () => {
  it('creates nothing until the emailed code comes back, then signs in and remembers the browser', async () => {
    const browser = new Browser();
    const username = uniqueName();
    const email = `${username}@example.test`;
    const res = await browser.register({ username, email });
    assert.equal(res.status, 202);
    assert.deepEqual(res.body.confirmation, { email, username, expired: false, emailSent: true, resendAfterSec: 30 });
    assert.equal(await accountOf(username), undefined, 'no account before the confirmation');
    assert.equal((await browser.me()).status, 401);
    assert.ok(browser.has('overcord-signup'));
    assert.equal(mailbox[0]!.subject, 'Confirme seu e-mail para criar sua conta no Overcord');

    const { code } = lastMailTo(email);
    assert.equal((await browser.confirm({ code: wrongCode(code) })).body.error.code, 'invalid_code');
    const done = await browser.confirm({ code });
    assert.equal(done.status, 201);
    assert.equal(done.body.user.username, username);
    assert.equal(done.body.user.email, email);
    assert.equal((await browser.me()).body.user.username, username);
    assert.ok(!browser.has('overcord-signup'), 'the ticket is spent');
    assert.ok(browser.has('overcord-device'));

    // the remembered browser signs in again with the password alone
    await browser.call('POST', '/api/auth/logout', {});
    mailbox = [];
    assert.equal((await browser.login(username)).body.user?.username, username);
    assert.equal(mailbox.filter((m) => /\b\d{6}\b/.test(m.text)).length, 0);
  });

  it('takes the address in any letter case and with spaces, and stores it in lowercase', async () => {
    const browser = new Browser();
    const username = uniqueName();
    const res = await browser.register({ username, email: `  ${username.toUpperCase()}@Example.TEST ` });
    assert.equal(res.status, 202);
    const email = `${username}@example.test`;
    assert.equal(res.body.confirmation.email, email);
    assert.equal((await browser.confirm({ code: lastMailTo(email).code })).status, 201);
    assert.equal((await accountOf(username))!.email, email);

    const again = await new Browser().register({ username: uniqueName(), email: ` ${email.toUpperCase()}` });
    assert.equal(again.status, 409);
    assert.equal(again.body.error.code, 'email_taken');
  });

  it('confirms from another browser by link, which gets no session, and the waiting browser then signs in on its own', async () => {
    const signer = new Browser();
    const username = uniqueName();
    const email = `${username}@example.test`;
    await signer.register({ username, email });
    const { token } = lastMailTo(email);
    assert.equal((await signer.status()).body.confirmation.username, username);

    const phone = new Browser();
    const opened = await phone.confirm({ token });
    assert.equal(opened.status, 200);
    assert.deepEqual(opened.body, { confirmed: true, username, alreadyConfirmed: false });
    assert.equal((await phone.me()).status, 401, 'the link proves the inbox, not the password');
    assert.ok(phone.has('overcord-device'), 'but the phone is remembered for its own login');

    const waiting = await signer.status();
    assert.equal(waiting.body.user.username, username);
    assert.equal((await signer.me()).status, 200);
    // the ticket signs in once
    assert.deepEqual((await signer.status()).body, { confirmation: null });

    // a used link says so instead of failing
    const reused = await new Browser().confirm({ token });
    assert.deepEqual(reused.body, { confirmed: true, username, alreadyConfirmed: true });
  });

  it('signs in the browser that signed up when it opens the link itself', async () => {
    const browser = new Browser();
    const username = uniqueName();
    const email = `${username}@example.test`;
    await browser.register({ username, email });
    const res = await browser.confirm({ token: lastMailTo(email).token });
    assert.equal(res.status, 201);
    assert.equal(res.body.user.username, username);
    assert.equal((await browser.me()).status, 200);
  });

  it('a code and the link used at once create one account', async () => {
    const browser = new Browser();
    const username = uniqueName();
    const email = `${username}@example.test`;
    await browser.register({ username, email });
    const { code, token } = lastMailTo(email);
    const [byCode, byLink] = await Promise.all([browser.confirm({ code }), new Browser().confirm({ token })]);
    assert.ok([200, 201].includes(byCode.status) && byLink.status === 200, JSON.stringify([byCode.body, byLink.body]));
    assert.equal((await db.select().from(users).where(eq(users.email, email))).length, 1);
  });

  it('tells a login with the password of an unconfirmed sign-up to confirm it, and lets that browser finish', async () => {
    const first = new Browser();
    const username = uniqueName();
    const email = `${username}@example.test`;
    await first.register({ username, email });

    const wrong = await new Browser().login(username, 'not the password');
    assert.equal(wrong.status, 401);
    assert.equal(wrong.body.error.code, 'invalid_credentials', 'a wrong password learns nothing about the sign-up');

    const other = new Browser();
    const res = await other.login(username);
    assert.equal(res.status, 403);
    assert.equal(res.body.error.code, 'email_unconfirmed');
    assert.match(res.body.error.message, /s\*+@example\.test/);
    assert.ok(other.has('overcord-signup'));
    const status = await other.status();
    assert.equal(status.body.confirmation.username, username);
    assert.notEqual(status.body.confirmation.email, email, 'the address is masked when found again');

    await skipResendPause(email);
    assert.equal((await other.resend()).status, 200);
    assert.equal((await other.confirm({ code: lastMailTo(email).code })).status, 201);
    assert.equal((await other.me()).body.user.username, username);
  });

  it('a resend sends a new code, the earlier code stops working and the earlier link keeps working', async () => {
    const browser = new Browser();
    const username = uniqueName();
    const email = `${username}@example.test`;
    await browser.register({ username, email });
    const first = lastMailTo(email);

    const tooSoon = await browser.resend();
    assert.equal(tooSoon.status, 429, 'a double click is not two emails');
    await skipResendPause(email);
    const resent = await browser.resend();
    assert.equal(resent.status, 200);
    assert.equal(resent.body.confirmation.username, username);
    const second = lastMailTo(email);
    assert.notEqual(second.token, first.token);

    if (first.code !== second.code) assert.equal((await browser.confirm({ code: first.code })).body.error.code, 'invalid_code');
    const res = await new Browser().confirm({ token: first.token });
    assert.equal(res.body.confirmed, true);
  });

  it('runs out of tries on a code, and a resend brings a fresh one', async () => {
    const browser = new Browser();
    const username = uniqueName();
    const email = `${username}@example.test`;
    await browser.register({ username, email });
    const { code } = lastMailTo(email);
    let last;
    for (let i = 0; i < config.AUTH_CODE_MAX_ATTEMPTS; i++) last = await browser.confirm({ code: wrongCode(code) });
    assert.equal(last!.body.error.code, 'too_many_attempts');
    assert.equal((await browser.confirm({ code })).body.error.code, 'too_many_attempts', 'not even the right one after that');

    await skipResendPause(email);
    assert.equal((await browser.resend()).status, 200);
    assert.equal((await browser.confirm({ code: lastMailTo(email).code })).status, 201);
  });

  it('an expired code or link renews with a resend, from the waiting screen or from the link', async () => {
    const browser = new Browser();
    const username = uniqueName();
    const email = `${username}@example.test`;
    await browser.register({ username, email });
    const { code, token } = lastMailTo(email);
    await lapse(email);

    assert.equal((await browser.status()).body.confirmation.expired, true);
    assert.equal((await browser.confirm({ code })).body.error.code, 'code_expired');
    const viaLink = await new Browser().confirm({ token });
    assert.equal(viaLink.status, 400);
    assert.equal(viaLink.body.error.code, 'code_expired');

    // the expired link's page asks for a new email with the same token
    await skipResendPause(email);
    const renewed = await new Browser().resend(token);
    assert.equal(renewed.status, 200);
    assert.equal(renewed.body.confirmation.expired, false);
    assert.equal((await browser.status()).body.confirmation.expired, false);
    assert.equal((await browser.confirm({ code: lastMailTo(email).code })).status, 201);
  });

  it('keeps the sign-up when the email cannot be sent, and the resend goes out once the provider is back', async () => {
    const browser = new Browser();
    const username = uniqueName();
    const email = `${username}@example.test`;
    mailStatus = 503;
    const res = await browser.register({ username, email });
    assert.equal(res.status, 202);
    assert.equal(res.body.confirmation.emailSent, false);
    assert.equal(res.body.confirmation.sendFailure, 'failed');

    await skipResendPause(email);
    const stillDown = await browser.resend();
    assert.equal(stillDown.status, 503);
    assert.equal(stillDown.body.error.code, 'email_unavailable');

    mailStatus = 200;
    await skipResendPause(email);
    assert.equal((await browser.resend()).status, 200);
    assert.equal((await browser.confirm({ code: lastMailTo(email).code })).status, 201);
  });

  it('limits how many emails an address gets, across new attempts and resends', async () => {
    const email = `${uniqueName('lim')}@example.test`;
    const browser = new Browser();
    for (let i = 0; i < 5; i++) assert.equal((await browser.register({ username: uniqueName(), email })).body.confirmation.emailSent, true);
    const sixth = await browser.register({ username: uniqueName(), email });
    assert.equal(sixth.status, 202, 'the attempt is still kept');
    assert.equal(sixth.body.confirmation.sendFailure, 'rate_limited');
    assert.ok(sixth.body.confirmation.resendAfterSec > 0);
    assert.ok((await attemptsOf(email)).length <= 5, 'one address does not fill the table');
  });

  it('signing up again with the same address starts over; confirming one attempt drops the others', async () => {
    const browser = new Browser();
    const email = `${uniqueName('again')}@example.test`;
    const first = uniqueName();
    await browser.register({ username: first, email });
    const firstMail = lastMailTo(email);
    const second = uniqueName();
    assert.equal((await browser.register({ username: second, email, password: `${PASSWORD} 2` })).status, 202);
    assert.equal((await attemptsOf(email)).length, 2);

    const res = await browser.confirm({ code: lastMailTo(email).code });
    assert.equal(res.body.user.username, second);
    assert.equal((await attemptsOf(email)).filter((row) => !row.confirmedAt).length, 0);
    assert.equal((await new Browser().confirm({ token: firstMail.token })).body.error.code, 'registration_not_found');
    assert.equal(await accountOf(first), undefined);
  });

  it('a retry with the same address does not spend the address\'s sign-ups for the hour', async () => {
    config.REGISTRATIONS_PER_IP_PER_HOUR = 1;
    const browser = new Browser();
    const email = `${uniqueName('ip')}@example.test`;
    assert.equal((await browser.register({ username: uniqueName(), email })).status, 202);
    assert.equal((await browser.register({ username: uniqueName(), email })).status, 202);
    const otherAddress = await browser.register({ username: uniqueName(), email: `${uniqueName('ip')}@example.test` });
    assert.equal(otherAddress.status, 429);
  });

  it('holds the username for the address that asked first, except for the same password correcting the address', async () => {
    const username = uniqueName();
    const typo = `${username}@exmaple.test`;
    await new Browser().register({ username, email: typo });

    const stranger = await new Browser().register({ username, email: `${uniqueName()}@example.test`, password: 'someone else entirely' });
    assert.equal(stranger.status, 409);
    assert.equal(stranger.body.error.code, 'username_taken');
    // case does not get around it either
    assert.equal((await new Browser().register({ username: username.toUpperCase(), email: `${uniqueName()}@example.test`, password: 'x'.repeat(12) })).status, 409);

    const owner = new Browser();
    const fixedEmail = `${username}@example.test`;
    assert.equal((await owner.register({ username, email: fixedEmail })).status, 202);
    assert.equal((await attemptsOf(typo)).length, 0, 'the mistyped attempt is gone');
    assert.equal((await owner.confirm({ code: lastMailTo(fixedEmail).code })).status, 201);
  });

  it('frees a username whose reservation lapsed, and the late attempt is told to start again', async () => {
    const username = uniqueName();
    const slowEmail = `${uniqueName('slow')}@example.test`;
    const slow = new Browser();
    await slow.register({ username, email: slowEmail });
    const { token } = lastMailTo(slowEmail);
    await lapse(slowEmail);

    const fast = new Browser();
    const fastEmail = `${uniqueName('fast')}@example.test`;
    assert.equal((await fast.register({ username, email: fastEmail, password: 'a different one' })).status, 202);
    assert.equal((await fast.confirm({ code: lastMailTo(fastEmail).code })).status, 201);

    await skipResendPause(slowEmail);
    const renew = await slow.resend();
    assert.equal(renew.status, 409);
    assert.equal(renew.body.error.code, 'username_taken');
    assert.match(renew.body.error.message, /Cadastre-se de novo/);
    assert.equal((await new Browser().resend(token)).status, 409);
  });

  it('refuses a username an account already has, and an address an account already has', async () => {
    const username = uniqueName();
    await db.insert(users).values({ id: crypto.randomUUID(), username, email: `${username}@example.test`, passwordHash: 'x' });
    const byName = await new Browser().register({ username: username.toUpperCase(), email: `${uniqueName()}@example.test` });
    assert.equal(byName.body.error.code, 'username_taken');
    const byEmail = await new Browser().register({ username: uniqueName(), email: `${username}@example.test` });
    assert.equal(byEmail.body.error.code, 'email_taken');
    assert.equal(mailbox.length, 0);
  });

  it('answers a made-up link or a browser without a sign-up plainly', async () => {
    const stranger = new Browser();
    assert.deepEqual((await stranger.status()).body, { confirmation: null });
    assert.equal((await stranger.confirm({ code: '123456' })).body.error.code, 'registration_not_found');
    assert.equal((await stranger.resend()).body.error.code, 'registration_not_found');
    assert.equal((await stranger.confirm({ token: 'A'.repeat(43) })).body.error.code, 'registration_not_found');
    assert.equal((await stranger.confirm({ token: 'short' })).body.error.code, 'registration_not_found');
    assert.equal((await stranger.confirm({ code: 'abc' })).body.error.code, 'invalid_code');
  });

  it('leaves accounts that existed before alone: they sign in without confirming anything', async () => {
    const username = uniqueName('old');
    await db.insert(users).values({ id: crypto.randomUUID(), username, email: null, passwordHash: await hashPassword(PASSWORD) });
    const res = await new Browser().login(username);
    assert.equal(res.status, 200);
    assert.equal(res.body.user.username, username);
  });

  it('lets a sign-up started while confirmation was on finish after it is turned off', async () => {
    const browser = new Browser();
    const username = uniqueName();
    const email = `${username}@example.test`;
    await browser.register({ username, email });
    config.EMAIL_CONFIRMATION_REQUIRED = false;
    assert.equal((await new Browser().login(username)).body.error.code, 'email_unconfirmed');
    assert.equal((await browser.confirm({ code: lastMailTo(email).code })).status, 201);
  });

  it('forgets attempts a week after their reservation lapsed', async () => {
    const username = uniqueName();
    const email = `${username}@example.test`;
    await new Browser().register({ username, email });
    await db.update(pendingRegistrations).set({ reservedUntil: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000) }).where(eq(pendingRegistrations.email, email));
    assert.ok((await sweepPendingRegistrations()) >= 1);
    assert.equal((await attemptsOf(email)).length, 0);
  });
});
