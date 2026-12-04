import fs from 'node:fs/promises';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { config } from '../../config/env.js';
import { parseCookies } from '../../http/cookies.js';
import { sendError, sendJson } from '../../http/respond.js';
import { resolveSession } from '../auth/session.js';
import { requireSession } from '../servers/serverHttp.js';
import { canViewProfile } from '../users/profileAccess.js';
import { findById } from '../users/users.js';
import { readActivityHistory, readOwnActivityHistory } from './activityHistory.js';
import { activityIconPath, isActivityIconId } from './activityIcons.js';

async function handleIcon(request: FastifyRequest<{ Params: { file: string } }>, reply: FastifyReply): Promise<void> {
  const sess = await requireSession(request, reply);
  if (!sess) return;
  const id = String(request.params.file || '').replace(/\.webp$/, '');
  if (!isActivityIconId(id)) return sendError(reply, 404, 'not_found', 'Ícone não encontrado.');
  let buffer: Buffer;
  try {
    buffer = await fs.readFile(activityIconPath(id));
  } catch {
    return sendError(reply, 404, 'not_found', 'Ícone não encontrado.');
  }
  reply.code(200)
    .header('Content-Type', 'image/webp')
    .header('Cache-Control', 'private, max-age=31536000, immutable')
    .header('X-Content-Type-Options', 'nosniff')
    .send(buffer);
}

/** `GET /api/users/:userId/activity` — the profile's "Atividade recente": the games and apps the account
 * was last seen with, newest first. Same access and the same 404 for "no" and "doesn't exist" as the
 * profile; empty, with `sharing: false`, while the account does not share its activity. */
async function handleHistory(request: FastifyRequest<{ Params: { userId: string } }>, reply: FastifyReply): Promise<void> {
  const sess = await resolveSession(parseCookies(request.headers.cookie || '')[config.SESSION_COOKIE]);
  if (!sess) return sendError(reply, 401, 'unauthenticated', 'Não autenticado.');
  const targetId = String(request.params.userId || '');
  const target = targetId ? await findById(targetId) : null;
  if (!target || !(await canViewProfile(sess.userId, target.id))) {
    return sendError(reply, 404, 'user_not_found', 'Conta não encontrada.');
  }
  const history = await readActivityHistory(target.id);
  if (!history) return sendError(reply, 404, 'user_not_found', 'Conta não encontrada.');
  sendJson(reply, 200, history);
}

/** `GET /api/activity/history` — the account's own history for its activity settings: every game and
 * app kept, hidden ones too and while it does not share, each with its icon. */
async function handleOwnHistory(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  const sess = await requireSession(request, reply);
  if (!sess) return;
  sendJson(reply, 200, { items: await readOwnActivityHistory(sess.userId) });
}

export function registerActivityRoutes(fastify: FastifyInstance): void {
  fastify.get('/api/activity/icons/:file', handleIcon);
  fastify.get('/api/activity/history', handleOwnHistory);
  fastify.get('/api/users/:userId/activity', handleHistory);
}
