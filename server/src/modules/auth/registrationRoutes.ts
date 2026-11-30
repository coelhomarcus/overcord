import crypto from 'node:crypto';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { config } from '../../config/env.js';
import { jsonBody, sendError, sendJson } from '../../http/respond.js';
import { clientIpOf, rateLimitSubjectOf, sessionOriginOf } from '../../http/clientInfo.js';
import { logger } from '../../lib/logger.js';
import type { User } from '../../db/schema.js';
import { sanitizeDisplayName } from '../profile/sanitize.js';
import { findByEmailLower, findById, findByUsernameLower, isValidEmail, normalizeEmail, privateUser } from '../users/users.js';
import { CODE_SEND_RULE, maskEmail, purposeError, rateLimitedReply, refusedBreachedPassword } from './accountConfirmation.js';
import { createUser } from './accounts.js';
import { clearSignupTicket, rememberThisBrowser, setSessionCookie, setSignupTicket, signupTicketOf } from './authCookies.js';
import { sendRegistrationConfirmationEmail } from './email.js';
import { noticeRegistration } from './loginAlert.js';
import { hashPassword, verifyPassword } from './password.js';
import {
  CONFIRM_LINK_PATH, checkPendingCode, confirmationRequired, confirmPendingRegistration, createPendingRegistration, deletePendingRegistration,
  findByLink, findByTicket, hasUnconfirmedAttempt, holdsTicket, identityConflict, isReservationLive, isSecret, removeTicket,
  renewPendingRegistration, reservationsOfUsername, type PendingRegistration,
} from './pendingRegistrations.js';
import * as ratelimit from './ratelimit.js';
import { checkRegistrationAllowed } from './registrationLimits.js';
import { createSession } from './session.js';
import { invalidUsernameMessage, isReservedUsername, isValidUsername } from './usernameRules.js';

// /api/auth/register and, with EMAIL_CONFIRMATION_REQUIRED on, the steps of a sign-up that waits for its email
// (pendingRegistrations.ts): checking on it, resending the email and confirming it by code or by link.

const log = logger.child({ component: 'auth' });

/** Constant-time compare even when lengths differ — timingSafeEqual throws
 * in that case, so we still spend an equal-length compare to avoid leaking
 * the correct code's length via timing. */
function safeCompare(a: unknown, b: unknown): boolean {
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  if (bufA.length !== bufB.length) {
    crypto.timingSafeEqual(bufA, bufA);
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

// Emails a sign-up can send, per address, whether from a new attempt or a resend: the same budget as any code
// email, so restarting the sign-up is no way around it.
const mailKey = (email: string) => `signup-mail:${normalizeEmail(email)}`;
// Wrong confirmation codes, per attempt: each code allows AUTH_CODE_MAX_ATTEMPTS, and this bounds them across resends.
const codeFailuresKey = (rowId: string) => `signup-code:${rowId}`;
// Links that match no attempt, per address, as with the email-change undo link.
const linkFailuresKey = (request: FastifyRequest) => `signup-link-ip:${rateLimitSubjectOf(request)}`;
// Between an email that went out and the next resend, so a double click is not two emails.
const RESEND_COOLDOWN_SEC = 30;
const RESEND_PAUSE_RULE: ratelimit.Rule = { windowMs: RESEND_COOLDOWN_SEC * 1000, max: 1 };
const resendPauseKey = (rowId: string) => `signup-resend:${rowId}`;

const TAKEN_MESSAGES = {
  username_taken: 'Esse nome de usuário passou a ser usado por outra conta. Cadastre-se de novo com outro nome.',
  email_taken: 'Esse e-mail já está em uso por uma conta. Entre nela ou recupere a senha em "Esqueceu sua senha?".',
} as const;

type SendOutcome = { sent: true } | { sent: false; reason: 'rate_limited'; retryAfterSec: number } | { sent: false; reason: 'failed' };

/** Emails the attempt's code and link. A failure is reported, never thrown: the attempt stays and can be resent. */
async function sendConfirmation(row: PendingRegistration, code: string, linkToken: string): Promise<SendOutcome> {
  const budget = await ratelimit.consume(mailKey(row.email), CODE_SEND_RULE);
  if (!budget.allowed) return { sent: false, reason: 'rate_limited', retryAfterSec: budget.retryAfterSec };
  try {
    // in the fragment, so the token never reaches a server log or a Referer header
    await sendRegistrationConfirmationEmail({ to: row.email, username: row.username, code, link: `${config.APP_URL}${CONFIRM_LINK_PATH}#${linkToken}` });
    // a resend right after this email waits RESEND_COOLDOWN_SEC
    await ratelimit.consume(resendPauseKey(row.id), RESEND_PAUSE_RULE).catch(() => {});
    return { sent: true };
  } catch (err) {
    log.error('could not send a sign-up confirmation', { pendingId: row.id, err });
    return { sent: false, reason: 'failed' };
  }
}

/** What the waiting screen shows. `email` in full only to the browser that just typed it (to spot a typo). */
function confirmationView(row: PendingRegistration, { fullEmail = false } = {}) {
  return {
    email: fullEmail ? row.email : maskEmail(row.email),
    username: row.username,
    expired: !isReservationLive(row),
  };
}

function sendOutcomeView(outcome: SendOutcome) {
  if (outcome.sent) return { emailSent: true, resendAfterSec: RESEND_COOLDOWN_SEC };
  return { emailSent: false, sendFailure: outcome.reason, resendAfterSec: outcome.reason === 'rate_limited' ? outcome.retryAfterSec : 0 };
}

/** Signs this browser in to a new account: the session, its device cookie (the email just proved it) and the
 * first-browser record that keeps the sign-in alert quiet for it. */
async function signInNewAccount(request: FastifyRequest, reply: FastifyReply, user: User): Promise<void> {
  const origin = sessionOriginOf(request);
  const { rawToken } = await createSession(user.id, origin);
  noticeRegistration(user.id, origin);
  setSessionCookie(request, reply, rawToken);
  await rememberThisBrowser(request, reply, user.id, 'app');
}

async function handleRegister(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  // REGISTRATION_CODE is the only gate keeping sign-ups closed —
  // without a lockout here it's brute-forceable at unlimited
  // speed. Same IP-lockout scheme as login (see ratelimit.ts, stored in Postgres), but its own
  // key namespace so failed logins/registrations from one IP don't block
  // the other.
  const ipKey = `reg-ip:${rateLimitSubjectOf(request)}`;
  const ipBlockedSec = await ratelimit.checkBlocked(ipKey);
  if (ipBlockedSec) {
    reply.header('Retry-After', String(ipBlockedSec));
    return sendError(reply, 429, 'rate_limited', 'Muitas tentativas. Tente novamente mais tarde.');
  }

  const body = jsonBody(request.body);
  const username = String(body.username == null ? '' : body.username).trim();
  const email = normalizeEmail(String(body.email == null ? '' : body.email));
  const password = String(body.password == null ? '' : body.password);
  const confirmPassword = String(body.confirmPassword == null ? '' : body.confirmPassword);
  const code = String(body.code == null ? '' : body.code);
  // optional: an older client sends none, and an empty one shows the username
  const displayName = sanitizeDisplayName(body.displayName);

  // fail closed: no code configured means registration is closed — never
  // "open by a forgotten config."
  if (!config.REGISTRATION_CODE) return sendError(reply, 403, 'registration_closed', 'Registro fechado.');
  if (!safeCompare(code, config.REGISTRATION_CODE)) {
    await ratelimit.recordFailure(ipKey);
    log.warn('registration with a wrong invite code', { ip: clientIpOf(request) });
    return sendError(reply, 403, 'invalid_code', 'Código de convite inválido.');
  }
  await ratelimit.reset(ipKey);

  if (!isValidUsername(username)) return sendError(reply, 400, 'invalid_username', invalidUsernameMessage());
  if (isReservedUsername(username)) {
    return sendError(reply, 409, 'username_taken', 'Esse nome de usuário ou e-mail já está em uso.');
  }
  if (!isValidEmail(email)) return sendError(reply, 400, 'invalid_email', 'Informe um e-mail válido.');
  if (password.length < config.MIN_PASSWORD_LEN || password.length > config.MAX_PASSWORD_LEN) {
    return sendError(reply, 400, 'weak_password', `Senha deve ter pelo menos ${config.MIN_PASSWORD_LEN} caracteres.`);
  }
  if (confirmPassword !== password) {
    return sendError(reply, 400, 'password_mismatch', 'As senhas não coincidem.');
  }

  const waits = confirmationRequired();
  if (config.EMAIL_CONFIRMATION_REQUIRED && !waits) log.warn('email confirmation is on but email delivery is not configured: creating the account without it');
  // Trying again with an address that already has an attempt (a lost email, a typo in the password) is the same
  // sign-up, so it does not spend the address's sign-ups for the hour.
  const retry = waits && await hasUnconfirmedAttempt(email);
  const gate = retry ? 'ok' : await checkRegistrationAllowed(rateLimitSubjectOf(request));
  if (gate !== 'ok') log.warn('registration refused', { gate, ip: clientIpOf(request) });
  if (gate === 'paused') {
    reply.header('Retry-After', '900');
    return sendError(reply, 429, 'registration_paused', 'Muitos cadastros no momento. Tente novamente mais tarde.');
  }
  if (gate === 'ip_limited') {
    reply.header('Retry-After', '3600');
    return sendError(reply, 429, 'rate_limited', 'Muitos cadastros deste endereço. Tente novamente mais tarde.');
  }

  if (await refusedBreachedPassword(reply, password)) return;

  if (await findByEmailLower(email)) return sendError(reply, 409, 'email_taken', 'Esse e-mail já está em uso.');
  if (waits) return startPendingRegistration(request, reply, { username, email, password, displayName });

  const passwordHash = await hashPassword(password);
  let user;
  try {
    // never 'admin' from a sign-up: administrators are provisioned explicitly
    // (`bun run admin:grant`, or the /admin area) — a username is not a credential.
    user = await createUser({ username, email, passwordHash, role: 'user', displayName });
  } catch (err: unknown) {
    if (err && (err as { code?: string }).code === 'account_identity_taken') return sendError(reply, 409, 'username_taken', 'Esse nome de usuário ou e-mail já está em uso.');
    throw err;
  }

  // the browser that created the account is a known one: its next login asks no emailed code
  await signInNewAccount(request, reply, user);
  log.info('account registered', { userId: user.id, username: user.username });
  // A new account has no friends or shared conversations, so scoped presence would deliver this
  // event to nobody.
  sendJson(reply, 201, { user: privateUser(user) });
}

/** Holds the sign-up until the address answers: no account yet, a ticket for this browser and an email with a
 * code and a link. `202 { confirmation }`, also when the email could not go out: the screen offers a resend. */
async function startPendingRegistration(
  request: FastifyRequest, reply: FastifyReply, input: { username: string; email: string; password: string; displayName: string },
): Promise<void> {
  if (await findByUsernameLower(input.username)) return sendError(reply, 409, 'username_taken', 'Esse nome de usuário já está em uso.');
  // Another address holding the name for its own attempt: the same password is the same person correcting the
  // address, whose old attempt goes away; anyone else waits for that reservation to lapse.
  for (const held of await reservationsOfUsername(input.username, input.email)) {
    if (!(await verifyPassword(input.password, held.passwordHash))) return sendError(reply, 409, 'username_taken', 'Esse nome de usuário já está em uso.');
    await deletePendingRegistration(held.id);
  }
  const passwordHash = await hashPassword(input.password);
  const { row, code, linkToken, ticket } = await createPendingRegistration({ ...input, passwordHash });
  setSignupTicket(request, reply, ticket);
  const outcome = await sendConfirmation(row, code, linkToken);
  log.info('sign-up waiting for its email', { pendingId: row.id, username: row.username, delivered: outcome.sent });
  sendJson(reply, 202, { confirmation: { ...confirmationView(row, { fullEmail: true }), ...sendOutcomeView(outcome) } });
}

/** The waiting screen's check, on load and while it waits: `{ user }` once the address was confirmed (here or on
 * another device), which signs this browser in once; else the attempt, or `{ confirmation: null }` without one. */
async function handleRegistrationStatus(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  const ticket = signupTicketOf(request);
  const row = await findByTicket(ticket);
  if (!row || !ticket) {
    if (ticket) clearSignupTicket(request, reply);
    return sendJson(reply, 200, { confirmation: null });
  }
  if (row.confirmedAt) {
    const user = row.userId ? await findById(row.userId) : null;
    await removeTicket(row.id, ticket);
    clearSignupTicket(request, reply);
    if (!user || user.status !== 'active') return sendJson(reply, 200, { confirmation: null });
    await signInNewAccount(request, reply, user);
    log.info('sign-up confirmed elsewhere, signed in here', { userId: user.id });
    return sendJson(reply, 200, { user: privateUser(user) });
  }
  sendJson(reply, 200, { confirmation: confirmationView(row) });
}

/** Which attempt a request means: the link's (`token`) when it carries one, else this browser's ticket. Answers
 * the request itself (and returns null) when there is none. */
async function attemptOf(request: FastifyRequest, reply: FastifyReply, token: string): Promise<PendingRegistration | null> {
  if (token) {
    const blocked = await ratelimit.checkBlocked(linkFailuresKey(request));
    if (blocked) { rateLimitedReply(reply, blocked); return null; }
    const row = isSecret(token) ? await findByLink(token) : null;
    if (!row) {
      await ratelimit.recordFailure(linkFailuresKey(request));
      sendError(reply, 404, 'registration_not_found', 'Este link não é mais válido. Cadastre-se de novo para receber outro.');
    }
    return row;
  }
  const row = await findByTicket(signupTicketOf(request));
  if (!row) sendError(reply, 404, 'registration_not_found', 'Não encontramos o seu cadastro. Cadastre-se de novo.');
  return row;
}

async function handleRegistrationResend(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  const body = jsonBody(request.body);
  const row = await attemptOf(request, reply, String(body.token ?? ''));
  if (!row) return;
  if (row.confirmedAt) return sendJson(reply, 200, { confirmed: true, username: row.username });
  // a lapsed attempt renews only while nobody took its name or address meanwhile
  const conflict = await identityConflict(row);
  if (conflict) return sendError(reply, 409, conflict, TAKEN_MESSAGES[conflict]);
  // the email that went out last started this pause (sendConfirmation)
  const cooldown = await ratelimit.consume(resendPauseKey(row.id), RESEND_PAUSE_RULE);
  if (!cooldown.allowed) return rateLimitedReply(reply, cooldown.retryAfterSec, 'Aguarde alguns segundos antes de pedir outro e-mail.');
  const renewed = await renewPendingRegistration(row.id);
  if (!renewed) return sendJson(reply, 200, { confirmed: true, username: row.username });
  const outcome = await sendConfirmation(renewed.row, renewed.code, renewed.linkToken);
  if (!outcome.sent && outcome.reason === 'rate_limited') {
    return rateLimitedReply(reply, outcome.retryAfterSec, 'Muitos e-mails enviados para esse endereço. Tente novamente mais tarde.');
  }
  if (!outcome.sent) return sendError(reply, 503, 'email_unavailable', 'Não foi possível enviar o e-mail agora. Tente novamente em alguns minutos.');
  log.info('sign-up confirmation resent', { pendingId: row.id });
  sendJson(reply, 200, { confirmation: { ...confirmationView(renewed.row), ...sendOutcomeView(outcome) } });
}

/** Confirms the address with the emailed `code` (this browser's attempt) or the link's `token` (any browser).
 * Creates the account; the browser that signed up is signed in, another one is told to sign in. */
async function handleRegistrationConfirm(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  const body = jsonBody(request.body);
  const token = String(body.token ?? '');
  const code = String(body.code ?? '').trim();
  if (!token && !/^\d{6}$/.test(code)) return sendError(reply, 400, 'invalid_code', 'Informe o código de 6 dígitos.');
  const row = await attemptOf(request, reply, token);
  if (!row) return;
  const ticket = signupTicketOf(request);
  const here = holdsTicket(row, ticket);

  if (!row.confirmedAt) {
    if (token) {
      if (!isReservationLive(row)) return sendError(reply, 400, 'code_expired', 'Este link expirou. Peça um novo e-mail para confirmar.');
    } else {
      const failures = codeFailuresKey(row.id);
      const blocked = await ratelimit.checkBlocked(failures);
      if (blocked) return rateLimitedReply(reply, blocked);
      const result = await checkPendingCode(row, code);
      if (!result.ok) {
        if (result.reason !== 'code_expired') await ratelimit.recordFailure(failures);
        log.warn('sign-up code refused', { pendingId: row.id, reason: result.reason });
        return purposeError(reply, result.reason);
      }
    }
  }

  const result = row.confirmedAt
    ? { ok: false as const, reason: 'already_confirmed' as const, userId: row.userId }
    : await confirmPendingRegistration(row.id);
  if (!result.ok && result.reason !== 'already_confirmed') {
    log.warn('sign-up confirmation lost its identity', { pendingId: row.id, reason: result.reason });
    return sendError(reply, 409, result.reason, TAKEN_MESSAGES[result.reason]);
  }
  const user = result.ok ? result.user : result.userId ? await findById(result.userId) : null;
  if (!user) return sendError(reply, 404, 'registration_not_found', 'Não encontramos o seu cadastro. Cadastre-se de novo.');
  if (result.ok) log.info('account registered', { userId: user.id, username: user.username, confirmedBy: token ? 'link' : 'code' });

  if (here && ticket && user.status === 'active') {
    await removeTicket(row.id, ticket);
    clearSignupTicket(request, reply);
    await signInNewAccount(request, reply, user);
    return sendJson(reply, result.ok ? 201 : 200, { user: privateUser(user) });
  }
  // Another browser opened the link: it proved the inbox, not the password, so it gets no session, only the
  // device cookie that spares it the new-browser code when it signs in.
  await rememberThisBrowser(request, reply, user.id, 'app');
  sendJson(reply, 200, { confirmed: true, username: user.username, alreadyConfirmed: !result.ok });
}

export function registerRegistrationRoutes(fastify: FastifyInstance): void {
  fastify.post('/api/auth/register', handleRegister);
  fastify.post('/api/auth/register/status', handleRegistrationStatus);
  fastify.post('/api/auth/register/resend', handleRegistrationResend);
  fastify.post('/api/auth/register/confirm', handleRegistrationConfirm);
}
