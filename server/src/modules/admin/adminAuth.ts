import type { FastifyReply, FastifyRequest } from 'fastify';
import { config } from '../../config/env.js';
import { sendError } from '../../http/respond.js';
import { parseCookies } from '../../http/cookies.js';
import { resolveSession } from '../auth/session.js';
import type { AuditActor } from './auditLog.js';
import { adminCookieName, requireAdminOrigin } from './adminOrigin.js';

/** HTTP guard for /api/admin/*. 401 without a session, 403 for anyone who is
 * not an active admin RIGHT NOW. */
export async function requireAdminSession(request: FastifyRequest, reply: FastifyReply) {
  if (!requireAdminOrigin(request, reply)) return null;
  const cookies = parseCookies(request.headers.cookie || '');
  const sess = await resolveSession(cookies[adminCookieName()], 'admin');
  if (!sess) {
    sendError(reply, 401, 'unauthenticated', 'Não autenticado.');
    return null;
  }
  if (sess.role !== 'admin') {
    sendError(reply, 403, 'forbidden', 'Apenas administradores.');
    return null;
  }
  return sess;
}

export async function requireAdmin(request: FastifyRequest, reply: FastifyReply): Promise<AuditActor | null> {
  const sess = await requireAdminSession(request, reply);
  return sess ? { id: sess.userId, username: sess.username } : null;
}

/** The admin's id for a read that answers with no JSON of its own (the media proxy's pictures),
 * or null. The same checks as requireAdminSession, without writing the reply. */
export async function adminSessionUserId(request: FastifyRequest): Promise<string | null> {
  const admin = config.ADMIN_ORIGIN;
  if (!admin || request.headers.host?.toLowerCase() !== admin.host) return null;
  const sess = await resolveSession(parseCookies(request.headers.cookie || '')[adminCookieName()], 'admin');
  return sess?.role === 'admin' ? sess.userId : null;
}
