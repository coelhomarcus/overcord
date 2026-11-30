import type { FastifyReply, FastifyRequest } from 'fastify';
import { config } from '../../config/env.js';
import { clearCookie, isSecureRequest, parseCookies, serializeCookie } from '../../http/cookies.js';
import { logger } from '../../lib/logger.js';
import { adminCookieName } from '../admin/adminOrigin.js';
import { KNOWN_LOGIN_SECONDS, rememberBrowser } from './loginAlert.js';
import { ADMIN_SESSION_SECONDS, type SessionScope } from './session.js';

// The cookies the auth routes set: the session, the device cookie of a browser the account uses, and the
// ticket of a sign-up waiting for its email (registrationRoutes.ts).

const log = logger.child({ component: 'auth' });

export function secureAuthCookie(request: FastifyRequest, scope: SessionScope): boolean {
  return scope === 'admin' ? config.ADMIN_ORIGIN?.secure === true : isSecureRequest(request.raw);
}

function deviceCookieName(scope: SessionScope, secure: boolean): string {
  const name = scope === 'admin' ? 'overcord-admin-device' : 'overcord-device';
  return secure ? `__Host-${name}` : name;
}

export function deviceCookieOf(request: FastifyRequest, scope: SessionScope): string | undefined {
  return parseCookies(request.headers.cookie || '')[deviceCookieName(scope, secureAuthCookie(request, scope))];
}

export function setSessionCookie(request: FastifyRequest, reply: FastifyReply, rawToken: string, scope: SessionScope = 'app'): void {
  const admin = scope === 'admin';
  const cookie = serializeCookie(admin ? adminCookieName() : config.SESSION_COOKIE, rawToken, {
    maxAgeSec: admin ? ADMIN_SESSION_SECONDS : config.SESSION_TTL_DAYS * 24 * 60 * 60,
    secure: secureAuthCookie(request, scope),
  });
  reply.header('Set-Cookie', cookie);
}

/** Marks this browser as one the account uses (its device cookie), after it proved who it is. Best-effort. */
export async function rememberThisBrowser(request: FastifyRequest, reply: FastifyReply, userId: string, scope: SessionScope): Promise<{ known: boolean } | null> {
  const device = await rememberBrowser(userId, scope, deviceCookieOf(request, scope)).catch((err) => {
    log.warn('could not remember the browser', { userId, scope, err });
    return null;
  });
  if (device) {
    const secure = secureAuthCookie(request, scope);
    reply.header('Set-Cookie', serializeCookie(deviceCookieName(scope, secure), device.token, { maxAgeSec: KNOWN_LOGIN_SECONDS, secure }));
  }
  return device;
}

// The browser that typed a pending sign-up's password: it may finish the sign-up with the emailed code, and is
// signed in once the address is confirmed, even from another device. Lasts as long as an attempt is kept.
const SIGNUP_TICKET_SECONDS = 8 * 24 * 60 * 60;

function signupCookieName(secure: boolean): string {
  return secure ? '__Host-overcord-signup' : 'overcord-signup';
}

export function signupTicketOf(request: FastifyRequest): string | undefined {
  return parseCookies(request.headers.cookie || '')[signupCookieName(isSecureRequest(request.raw))];
}

export function setSignupTicket(request: FastifyRequest, reply: FastifyReply, ticket: string): void {
  const secure = isSecureRequest(request.raw);
  reply.header('Set-Cookie', serializeCookie(signupCookieName(secure), ticket, { maxAgeSec: SIGNUP_TICKET_SECONDS, secure }));
}

export function clearSignupTicket(request: FastifyRequest, reply: FastifyReply): void {
  const secure = isSecureRequest(request.raw);
  reply.header('Set-Cookie', clearCookie(signupCookieName(secure), { secure }));
}
