import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { config } from '../../config/env.js';
import { sendJson, sendError, jsonBody } from '../../http/respond.js';
import { parseCookies } from '../../http/cookies.js';
import { resolveSession } from '../auth/session.js';
import * as floodControl from '../../realtime/floodControl.js';
import { sendToAccount } from '../presence/knownPeers.js';
import { MAX_SUPPORT_MESSAGE, parseSupportMessage, parseSupportTicketInput } from './supportPolicy.js';
import { addOwnMessage, createTicket, getOwnTicket, listOwnTickets, markOwnTicketSeen } from './supportRepository.js';

type IdParams = { id: string };

async function sessionUserId(request: FastifyRequest, reply: FastifyReply): Promise<string | null> {
  const cookies = parseCookies(request.headers.cookie || '');
  const sess = await resolveSession(cookies[config.SESSION_COOKIE]);
  if (!sess) {
    sendError(reply, 401, 'unauthenticated', 'Não autenticado.');
    return null;
  }
  return sess.userId;
}

/** Tells the account's tabs that a ticket changed, so they read it again. */
export function notifySupportUpdated(userId: string, ticketId: string): void {
  sendToAccount(userId, { t: 'support-updated', ticketId });
}

async function handleList(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  const userId = await sessionUserId(request, reply);
  if (userId) sendJson(reply, 200, { items: await listOwnTickets(userId) });
}

async function handleCreate(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  const userId = await sessionUserId(request, reply);
  if (!userId) return;
  if (!floodControl.allow(`support-ticket:${userId}`, { windowMs: 60 * 60_000, max: 5 })) {
    return sendError(reply, 429, 'rate_limited', 'Você abriu muitos tickets seguidos. Tente de novo mais tarde.');
  }
  const input = parseSupportTicketInput(jsonBody(request.body));
  if (!input) return sendError(reply, 400, 'invalid_ticket', 'Confira o assunto e a mensagem do ticket.');
  const ticket = await createTicket(userId, input);
  // the account's other tabs list it too
  notifySupportUpdated(userId, ticket.id);
  sendJson(reply, 201, { ticket });
}

async function handleGet(request: FastifyRequest<{ Params: IdParams }>, reply: FastifyReply): Promise<void> {
  const userId = await sessionUserId(request, reply);
  if (!userId) return;
  const ticket = await getOwnTicket(userId, request.params.id);
  if (!ticket) return sendError(reply, 404, 'not_found', 'Ticket não encontrado.');
  sendJson(reply, 200, ticket);
}

async function handleReply(request: FastifyRequest<{ Params: IdParams }>, reply: FastifyReply): Promise<void> {
  const userId = await sessionUserId(request, reply);
  if (!userId) return;
  if (!floodControl.allow(`support-message:${userId}`, { windowMs: 60 * 60_000, max: 60 })) {
    return sendError(reply, 429, 'rate_limited', 'Você mandou muitas mensagens seguidas. Tente de novo mais tarde.');
  }
  const body = parseSupportMessage(jsonBody(request.body).body);
  if (!body) return sendError(reply, 400, 'invalid_ticket', `Escreva a mensagem (até ${MAX_SUPPORT_MESSAGE} caracteres).`);
  const message = await addOwnMessage(userId, request.params.id, body);
  if (!message) return sendError(reply, 404, 'not_found', 'Ticket não encontrado.');
  notifySupportUpdated(userId, request.params.id);
  sendJson(reply, 201, { message });
}

async function handleSeen(request: FastifyRequest<{ Params: IdParams }>, reply: FastifyReply): Promise<void> {
  const userId = await sessionUserId(request, reply);
  if (!userId) return;
  if (await markOwnTicketSeen(userId, request.params.id)) notifySupportUpdated(userId, request.params.id);
  sendJson(reply, 200, { ok: true });
}

export function registerSupportRoutes(fastify: FastifyInstance): void {
  fastify.get('/api/support/tickets', handleList);
  fastify.post('/api/support/tickets', handleCreate);
  fastify.get('/api/support/tickets/:id', handleGet);
  fastify.post('/api/support/tickets/:id/messages', handleReply);
  fastify.post('/api/support/tickets/:id/seen', handleSeen);
}
