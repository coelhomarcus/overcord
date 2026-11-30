import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { config } from '../../config/env.js';
import { sendJson, sendError, jsonBody } from '../../http/respond.js';
import { parseCookies } from '../../http/cookies.js';
import { resolveSession } from '../auth/session.js';
import * as floodControl from '../../realtime/floodControl.js';
import { sendToAccount } from '../presence/knownPeers.js';
import { parseFeedbackInput } from './feedbackPolicy.js';
import { createFeedback, listOwnFeedback, markOwnFeedbackSeen } from './feedbackRepository.js';

async function sessionUserId(request: FastifyRequest, reply: FastifyReply): Promise<string | null> {
  const cookies = parseCookies(request.headers.cookie || '');
  const sess = await resolveSession(cookies[config.SESSION_COOKIE]);
  if (!sess) {
    sendError(reply, 401, 'unauthenticated', 'Não autenticado.');
    return null;
  }
  return sess.userId;
}

async function handleList(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  const userId = await sessionUserId(request, reply);
  if (userId) sendJson(reply, 200, { items: await listOwnFeedback(userId) });
}

async function handleCreate(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  const userId = await sessionUserId(request, reply);
  if (!userId) return;
  if (!floodControl.allow(`feedback:${userId}`, { windowMs: 60 * 60_000, max: 10 })) {
    return sendError(reply, 429, 'rate_limited', 'Você enviou muitos feedbacks seguidos. Tente de novo mais tarde.');
  }
  const input = parseFeedbackInput(jsonBody(request.body));
  if (!input) return sendError(reply, 400, 'invalid_feedback', 'Confira o título e a descrição do feedback.');
  const item = await createFeedback(userId, input);
  // the account's other tabs list it too
  sendToAccount(userId, { t: 'feedback-updated' });
  sendJson(reply, 201, { item });
}

async function handleSeen(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  const userId = await sessionUserId(request, reply);
  if (!userId) return;
  if (await markOwnFeedbackSeen(userId)) sendToAccount(userId, { t: 'feedback-updated' });
  sendJson(reply, 200, { ok: true });
}

export function registerFeedbackRoutes(fastify: FastifyInstance): void {
  fastify.get('/api/feedback', handleList);
  fastify.post('/api/feedback', handleCreate);
  fastify.post('/api/feedback/seen', handleSeen);
}
