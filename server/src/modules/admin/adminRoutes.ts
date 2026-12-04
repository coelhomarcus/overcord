import crypto from 'node:crypto';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { sendJson, sendError, jsonBody } from '../../http/respond.js';
import type { ErrorCode } from '../../http/errors.js';
import * as floodControl from '../../realtime/floodControl.js';
import { requireAdmin, requireAdminSession } from './adminAuth.js';
import { confirmPassword, sendSecondFactorChallenge, verifySecondFactor, type CurrentEmailPurpose } from '../auth/accountConfirmation.js';
import { hasAuthenticator } from '../auth/authenticators.js';
import { findById } from '../users/users.js';
import { normalizeReason, parseTurboGrantPeriod } from './adminPolicy.js';
import { listAudit } from './auditLog.js';
import {
  deleteUserAccount, getAdminUser, listAdminUsers, reactivateUser, revokeUserSessions, setAdminRole, setUserBadge, setUserTurbo, suspendUser,
  type AdminRoleResult, type BadgeActionResult, type TurboActionResult, type UserActionResult,
} from './adminUsers.js';
import {
  assignServerOwner, deleteServerAsAdmin, getAdminServer, listAdminServers, reactivateServer, suspendServer,
  type ServerActionResult,
} from './adminServers.js';
import { getAdminWebhook, listAdminWebhooks, revokeWebhook, type WebhookActionResult } from './adminWebhooks.js';
import { getAdminConnectionsOverview, getAdminUserProfile, removeUserConnection, resyncUserConnection, type ConnectionActionResult } from './adminConnections.js';
import { claimReport, getAdminReport, listAdminReports, resolveReport, type ReportActionResult } from './adminReports.js';
import { getAdminFeedback, listAdminFeedback, reviewFeedback } from './adminFeedback.js';
import { parseFeedbackReview } from '../feedback/feedbackPolicy.js';
import { getAdminSupportTicket, listAdminSupport, replyToTicket, setTicketStatus } from './adminSupport.js';
import { MAX_SUPPORT_MESSAGE, isSupportStatus, parseSupportReply } from '../support/supportPolicy.js';
import { createOfficialAccount, findOfficialUser, getOfficialAccount, updateOfficialProfile, type OfficialActionResult } from '../official/officialAccount.js';
import { createAnnouncement, listAnnouncements } from '../official/announcements.js';
import { encodeAndStoreProfileImage, ProfileImageProcessingError } from '../profile/avatarUpload.js';
import { parseCropParam } from '../attachments/imageCrop.js';
import { hasRoomFor } from '../attachments/attachmentQuota.js';
import { config } from '../../config/env.js';
import { getSystemInfo } from './adminSystem.js';
import { getAdminCallMetrics } from './adminCallMetrics.js';
import { getAdminInsights } from './adminInsights.js';
import { SweepInProgressError, sweepOrphans } from '../attachments/orphanSweeper.js';
import { backupRunning, getBackupInfo, handleBackupDownload, issueDownloadToken, pgDumpAvailable } from '../backups/backupDownload.js';
import type { ReportAction } from '../reports/reportsPolicy.js';
import { isBadgeId } from '../badges/badgeCatalog.js';

type Query = Record<string, string | undefined>;
type IdParams = { id: string };
type BadgeParams = { id: string; badge: string };
type ConnectionParams = { id: string; connectionId: string };

const ERRORS: Record<string, [number, ErrorCode, string]> = {
  not_found: [404, 'not_found', 'Não encontrado.'],
  forbidden: [403, 'forbidden', 'Você não tem mais permissão de administrador.'],
  self: [409, 'self_action', 'Você não pode fazer isso na própria conta.'],
  last_admin: [409, 'last_admin', 'Essa conta é o último administrador ativo.'],
  already_suspended: [409, 'already_suspended', 'Já está suspenso.'],
  not_suspended: [409, 'not_suspended', 'Não está suspenso.'],
  not_member: [409, 'not_member', 'Essa conta não é membro do servidor.'],
  confirmation_mismatch: [400, 'confirmation_mismatch', 'A confirmação não confere.'],
  already_admin: [409, 'already_admin', 'Essa conta já é administradora.'],
  not_admin: [409, 'not_admin', 'Essa conta não é administradora.'],
  already_held: [409, 'already_held', 'Essa conta já tem essa insígnia.'],
  not_held: [409, 'not_held', 'Essa conta não tem essa insígnia.'],
  turbo_not_held: [409, 'not_held', 'Essa conta não tem Turbo.'],
  turbo_ends_before: [409, 'conflict', 'O Turbo atual já vai além dessa data.'],
  target_inactive: [409, 'target_inactive', 'Só uma conta ativa pode virar administradora.'],
  already_closed: [409, 'already_closed', 'Essa denúncia já foi encerrada.'],
  not_open: [409, 'not_open', 'Essa denúncia já está em análise.'],
  invalid_action: [400, 'invalid_action', 'Essa ação não se aplica a esse tipo de denúncia.'],
  action_failed: [409, 'action_failed', 'Não foi possível aplicar a ação; a denúncia continua aberta.'],
  busy: [409, 'conflict', 'Outra decisão sobre esta denúncia está em andamento. Atualize e confira o resultado.'],
  admin_confirmation_required: [403, 'admin_confirmation_required', 'Para agir sobre outro administrador, confirme com sua senha e um código enviado ao seu e-mail.'],
};

async function runSweep(reply: FastifyReply, opts: Parameters<typeof sweepOrphans>[0]): Promise<void> {
  try {
    sendJson(reply, 200, { result: await sweepOrphans(opts) });
  } catch (err) {
    if (!(err instanceof SweepInProgressError)) throw err;
    sendError(reply, 409, 'conflict', err.message);
  }
}

const OFFICIAL_ERRORS: Record<Exclude<OfficialActionResult['code'], 'ok'>, [number, ErrorCode, string]> = {
  forbidden: [403, 'forbidden', 'Você não tem mais permissão de administrador.'],
  official_exists: [409, 'official_exists', 'A conta oficial já existe.'],
  invalid_username: [400, 'invalid_username', 'Nome de usuário inválido (letras, números, . _ -).'],
  username_taken: [409, 'username_taken', 'Esse nome de usuário já está em uso.'],
  not_found: [409, 'no_official_account', 'Crie a conta oficial primeiro.'],
};

function respondOfficial(reply: FastifyReply, result: OfficialActionResult): void {
  if (result.code === 'ok') return sendJson(reply, 200, { account: result.account });
  const [status, code, message] = OFFICIAL_ERRORS[result.code];
  sendError(reply, status, code, message);
}

/** The preamble of an action that changes content rather than restricts anyone (answering feedback,
 * the official account): an active admin right now, inside the action rate limit, with no reason asked,
 * since the content itself is what gets audited. */
async function acting(request: FastifyRequest, reply: FastifyReply) {
  const session = await requireAdminSession(request, reply);
  if (!session) return null;
  const actor = { id: session.userId, username: session.username };
  if (!floodControl.allow(`admin-action:${actor.id}`, { windowMs: 60_000, max: 30 })) {
    sendError(reply, 429, 'rate_limited', 'Muitas ações seguidas. Espere um pouco.');
    return null;
  }
  return { actor, body: request.body == null || Buffer.isBuffer(request.body) ? {} : jsonBody(request.body) };
}

function respond(reply: FastifyReply, result: UserActionResult | ServerActionResult | WebhookActionResult | ReportActionResult | AdminRoleResult | BadgeActionResult | TurboActionResult | ConnectionActionResult | { code: 'ok' | 'not_found' | 'forbidden' }): void {
  if (result.code === 'ok') return sendJson(reply, 200, { ok: true });
  const [status, code, message] = ERRORS[result.code] ?? [500, 'internal_error', 'Erro interno.'];
  sendError(reply, status, code, message);
}

/** Auth + the shared preamble of every mutating action: an active admin RIGHT
 * NOW, inside the destructive-action rate limit, with a written reason. */
async function mutating(request: FastifyRequest, reply: FastifyReply) {
  const session = await requireAdminSession(request, reply);
  if (!session) return null;
  const actor = { id: session.userId, username: session.username };
  if (!floodControl.allow(`admin-action:${actor.id}`, { windowMs: 60_000, max: 30 })) {
    sendError(reply, 429, 'rate_limited', 'Muitas ações seguidas. Espere um pouco.');
    return null;
  }
  const body = request.body == null ? {} : jsonBody(request.body);
  const reason = normalizeReason(body.reason);
  if (!reason) {
    sendError(reply, 400, 'reason_required', 'Informe o motivo (3 a 500 caracteres).');
    return null;
  }
  return { actor, reason, body, session };
}

type Mutating = NonNullable<Awaited<ReturnType<typeof mutating>>>;
type StepUpPurpose = Extract<CurrentEmailPurpose, 'admin_role_change' | 'admin_backup' | 'admin_account_action'>;

// What a stolen panel session must not be able to do on its own: the acting admin's current password, then a code
// from their authenticator app (or a recovery code), bound to this session, the action, its target and the reason.
const stepUpScope = (m: Mutating, action: string, targetId: string) =>
  crypto.createHash('sha256').update(JSON.stringify([m.session.tokenHash, action, targetId, m.reason])).digest('hex');

/** The first step: checks the password and sends the code, answering `{ codeRequired, email }`. */
async function sendStepUpCode(reply: FastifyReply, m: Mutating, purpose: StepUpPurpose, scope: string): Promise<void> {
  if (!await confirmPassword(reply, m.session, String(m.body.password ?? ''))) return;
  const user = await findById(m.actor.id);
  if (user?.role !== 'admin' || user.status !== 'active' || !(await hasAuthenticator(user.id))) {
    return sendError(reply, 403, 'forbidden', 'Você não tem mais permissão de administrador.');
  }
  return sendSecondFactorChallenge(reply, user, purpose, scope);
}

/** The second step: the body's `code`. Answers the request itself when it is refused. */
const verifyStepUp = (request: FastifyRequest, reply: FastifyReply, m: Mutating, purpose: StepUpPurpose, scope: string) =>
  verifySecondFactor(request, reply, m.session, purpose, scope);

type AdminAccountAction = 'suspend' | 'delete';

/** Suspending or deleting ANOTHER administrator asks the step-up too (the action re-checks the role under its
 * locks). true: confirmed; false: not needed here; null: refused, and the request was answered. */
async function confirmAdminTarget(request: FastifyRequest, reply: FastifyReply, m: Mutating, action: AdminAccountAction, targetId: string): Promise<boolean | null> {
  const target = await findById(targetId);
  if (target?.role !== 'admin' || target.id === m.actor.id) return false;
  return (await verifyStepUp(request, reply, m, 'admin_account_action', stepUpScope(m, action, targetId))) ? true : null;
}

async function reading<T>(request: FastifyRequest, reply: FastifyReply, run: () => Promise<T | 'invalid_cursor' | null>): Promise<void> {
  if (!(await requireAdmin(request, reply))) return;
  const result = await run();
  if (result === 'invalid_cursor') return sendError(reply, 400, 'invalid_cursor', 'Cursor inválido.');
  if (result === null) return sendError(reply, 404, 'not_found', 'Não encontrado.');
  sendJson(reply, 200, result);
}

export function registerAdminRoutes(fastify: FastifyInstance): void {
  fastify.get('/api/admin/users', (request: FastifyRequest<{ Querystring: Query }>, reply) => reading(request, reply, () => {
    const { q, status, role, from, to, cursor } = request.query;
    return listAdminUsers({ q, status, role, from, to }, cursor);
  }));
  fastify.get('/api/admin/users/:id', (request: FastifyRequest<{ Params: IdParams }>, reply) => reading(request, reply, () => getAdminUser(request.params.id)));
  // the profile as a visitor sees it, with the account's connections as the panel manages them
  fastify.get('/api/admin/users/:id/profile', (request: FastifyRequest<{ Params: IdParams }>, reply) => reading(request, reply, () => getAdminUserProfile(request.params.id)));
  fastify.post('/api/admin/users/:id/connections/:connectionId/resync', async (request: FastifyRequest<{ Params: ConnectionParams }>, reply) => {
    const m = await mutating(request, reply);
    if (m) respond(reply, await resyncUserConnection({ actor: m.actor, reason: m.reason, requestId: request.id }, request.params.id, request.params.connectionId));
  });
  fastify.delete('/api/admin/users/:id/connections/:connectionId', async (request: FastifyRequest<{ Params: ConnectionParams }>, reply) => {
    const m = await mutating(request, reply);
    if (m) respond(reply, await removeUserConnection({ actor: m.actor, reason: m.reason, requestId: request.id }, request.params.id, request.params.connectionId));
  });

  for (const action of ['suspend', 'delete'] as const) {
    fastify.post(`/api/admin/users/:id/${action}/request`, async (request: FastifyRequest<{ Params: IdParams }>, reply) => {
      const m = await mutating(request, reply);
      if (!m) return;
      const target = await findById(request.params.id);
      if (!target) return sendError(reply, 404, 'not_found', 'Não encontrado.');
      if (target.role !== 'admin') return sendError(reply, 409, 'not_admin', 'Essa conta não é administradora.');
      await sendStepUpCode(reply, m, 'admin_account_action', stepUpScope(m, action, target.id));
    });
  }
  fastify.post('/api/admin/users/:id/suspend', async (request: FastifyRequest<{ Params: IdParams }>, reply) => {
    const m = await mutating(request, reply);
    if (!m) return;
    const adminConfirmed = await confirmAdminTarget(request, reply, m, 'suspend', request.params.id);
    if (adminConfirmed === null) return;
    respond(reply, await suspendUser({ actor: m.actor, reason: m.reason, requestId: request.id }, request.params.id, { adminConfirmed }));
  });
  fastify.post('/api/admin/users/:id/reactivate', async (request: FastifyRequest<{ Params: IdParams }>, reply) => {
    const m = await mutating(request, reply);
    if (m) respond(reply, await reactivateUser({ actor: m.actor, reason: m.reason, requestId: request.id }, request.params.id));
  });
  fastify.post('/api/admin/users/:id/revoke-sessions', async (request: FastifyRequest<{ Params: IdParams }>, reply) => {
    const m = await mutating(request, reply);
    if (m) respond(reply, await revokeUserSessions({ actor: m.actor, reason: m.reason, requestId: request.id }, request.params.id));
  });
  for (const action of ['grant', 'revoke'] as const) {
    const path = `/api/admin/users/:id/${action}-admin`;
    fastify.post(`${path}/request`, async (request: FastifyRequest<{ Params: IdParams }>, reply) => {
      const m = await mutating(request, reply);
      if (m) await sendStepUpCode(reply, m, 'admin_role_change', stepUpScope(m, action, request.params.id));
    });
    fastify.post(path, async (request: FastifyRequest<{ Params: IdParams }>, reply) => {
      const m = await mutating(request, reply);
      if (!m || !await verifyStepUp(request, reply, m, 'admin_role_change', stepUpScope(m, action, request.params.id))) return;
      respond(reply, await setAdminRole({ actor: m.actor, reason: m.reason, requestId: request.id }, request.params.id, action));
    });
  }
  for (const [method, action] of [['post', 'grant'], ['delete', 'revoke']] as const) {
    fastify[method]('/api/admin/users/:id/badges/:badge', async (request: FastifyRequest<{ Params: BadgeParams }>, reply) => {
      const { badge } = request.params;
      if (!isBadgeId(badge)) return sendError(reply, 404, 'not_found', 'Insígnia desconhecida.');
      const m = await mutating(request, reply);
      if (m) respond(reply, await setUserBadge({ actor: m.actor, reason: m.reason, requestId: request.id }, request.params.id, badge, action));
    });
  }
  // Turbo by hand: `duration` ('1d', '7d', '30d', '365d') or `until` adds to what the account holds; DELETE ends it now
  fastify.post('/api/admin/users/:id/turbo', async (request: FastifyRequest<{ Params: IdParams }>, reply) => {
    const m = await mutating(request, reply);
    if (!m) return;
    const period = parseTurboGrantPeriod(m.body);
    if (!period) return sendError(reply, 400, 'invalid_request', 'Escolha 1 dia, 1 semana, 1 mês ou uma data nos próximos 12 meses.');
    respond(reply, await setUserTurbo({ actor: m.actor, reason: m.reason, requestId: request.id }, request.params.id, period));
  });
  fastify.delete('/api/admin/users/:id/turbo', async (request: FastifyRequest<{ Params: IdParams }>, reply) => {
    const m = await mutating(request, reply);
    if (m) respond(reply, await setUserTurbo({ actor: m.actor, reason: m.reason, requestId: request.id }, request.params.id, null));
  });
  fastify.delete('/api/admin/users/:id', async (request: FastifyRequest<{ Params: IdParams }>, reply) => {
    const m = await mutating(request, reply);
    if (!m) return;
    const adminConfirmed = await confirmAdminTarget(request, reply, m, 'delete', request.params.id);
    if (adminConfirmed === null) return;
    respond(reply, await deleteUserAccount({ actor: m.actor, reason: m.reason, requestId: request.id }, request.params.id, String(m.body.confirm ?? ''), { adminConfirmed }));
  });

  fastify.get('/api/admin/servers', (request: FastifyRequest<{ Querystring: Query }>, reply) => reading(request, reply, () => {
    const { q, status, orphan, cursor } = request.query;
    return listAdminServers({ q, status, orphan: orphan === '1' }, cursor);
  }));
  fastify.get('/api/admin/servers/:id', (request: FastifyRequest<{ Params: IdParams; Querystring: Query }>, reply) => reading(request, reply, () => getAdminServer(request.params.id, request.query.cursor)));
  fastify.post('/api/admin/servers/:id/suspend', async (request: FastifyRequest<{ Params: IdParams }>, reply) => {
    const m = await mutating(request, reply);
    if (m) respond(reply, await suspendServer({ actor: m.actor, reason: m.reason, requestId: request.id }, request.params.id));
  });
  fastify.post('/api/admin/servers/:id/reactivate', async (request: FastifyRequest<{ Params: IdParams }>, reply) => {
    const m = await mutating(request, reply);
    if (m) respond(reply, await reactivateServer({ actor: m.actor, reason: m.reason, requestId: request.id }, request.params.id));
  });
  fastify.post('/api/admin/servers/:id/owner', async (request: FastifyRequest<{ Params: IdParams }>, reply) => {
    const m = await mutating(request, reply);
    if (!m) return;
    const userId = String(m.body.userId ?? '');
    if (!userId) return sendError(reply, 400, 'invalid_request', 'Informe o novo dono.');
    respond(reply, await assignServerOwner({ actor: m.actor, reason: m.reason, requestId: request.id }, request.params.id, userId));
  });
  fastify.delete('/api/admin/servers/:id', async (request: FastifyRequest<{ Params: IdParams }>, reply) => {
    const m = await mutating(request, reply);
    if (m) respond(reply, await deleteServerAsAdmin({ actor: m.actor, reason: m.reason, requestId: request.id }, request.params.id, String(m.body.confirm ?? '')));
  });

  fastify.get('/api/admin/webhooks', (request: FastifyRequest<{ Querystring: Query }>, reply) => reading(request, reply, () => {
    const { q, cursor } = request.query;
    return listAdminWebhooks({ q }, cursor);
  }));
  fastify.get('/api/admin/webhooks/:id', (request: FastifyRequest<{ Params: IdParams }>, reply) => reading(request, reply, () => getAdminWebhook(request.params.id)));
  fastify.post('/api/admin/webhooks/:id/revoke', async (request: FastifyRequest<{ Params: IdParams }>, reply) => {
    const m = await mutating(request, reply);
    if (m) respond(reply, await revokeWebhook({ actor: m.actor, reason: m.reason, requestId: request.id }, request.params.id));
  });

  fastify.get('/api/admin/reports', (request: FastifyRequest<{ Querystring: Query }>, reply) => reading(request, reply, () => {
    const { status, targetType, cursor } = request.query;
    return listAdminReports({ status, targetType }, cursor);
  }));
  fastify.get('/api/admin/reports/:id', async (request: FastifyRequest<{ Params: IdParams }>, reply) => {
    const actor = await requireAdmin(request, reply);
    if (!actor) return;
    const detail = await getAdminReport({ actor, requestId: request.id }, request.params.id);
    if (!detail) return sendError(reply, 404, 'not_found', 'Não encontrado.');
    sendJson(reply, 200, detail);
  });
  fastify.post('/api/admin/reports/:id/claim', async (request: FastifyRequest<{ Params: IdParams }>, reply) => {
    const m = await mutating(request, reply);
    if (m) respond(reply, await claimReport({ actor: m.actor, reason: m.reason, requestId: request.id }, request.params.id));
  });
  fastify.post('/api/admin/reports/:id/resolve', async (request: FastifyRequest<{ Params: IdParams }>, reply) => {
    const m = await mutating(request, reply);
    if (!m) return;
    const action = m.body.action == null || m.body.action === '' ? null : String(m.body.action) as ReportAction;
    if (action !== null && !['suspend_user', 'suspend_server', 'delete_message'].includes(action)) {
      return sendError(reply, 400, 'invalid_action', 'Ação inválida.');
    }
    respond(reply, await resolveReport({ actor: m.actor, reason: m.reason, requestId: request.id }, request.params.id, { dismiss: m.body.dismiss === true, action }));
  });

  fastify.get('/api/admin/feedback', (request: FastifyRequest<{ Querystring: Query }>, reply) => reading(request, reply, () => {
    const { status, category, cursor } = request.query;
    return listAdminFeedback({ status, category }, cursor);
  }));
  fastify.get('/api/admin/feedback/:id', (request: FastifyRequest<{ Params: IdParams }>, reply) => reading(request, reply, () => getAdminFeedback(request.params.id)));
  // the status and the answer the author reads, set together
  fastify.post('/api/admin/feedback/:id/review', async (request: FastifyRequest<{ Params: IdParams }>, reply) => {
    const a = await acting(request, reply);
    if (!a) return;
    const review = parseFeedbackReview(a.body);
    if (!review) return sendError(reply, 400, 'invalid_feedback', 'Escolha uma situação válida; a resposta vai até 2000 caracteres.');
    const result = await reviewFeedback({ actor: a.actor, requestId: request.id }, request.params.id, review);
    if (result.code === 'ok') return sendJson(reply, 200, { ok: true });
    respond(reply, result);
  });

  // support tickets (modules/support): the queue, a ticket's conversation, answering and its status
  fastify.get('/api/admin/support', (request: FastifyRequest<{ Querystring: Query }>, reply) => reading(request, reply, () => {
    const { status, category, cursor } = request.query;
    return listAdminSupport({ status, category }, cursor);
  }));
  fastify.get('/api/admin/support/:id', (request: FastifyRequest<{ Params: IdParams }>, reply) => reading(request, reply, () => getAdminSupportTicket(request.params.id)));
  fastify.post('/api/admin/support/:id/reply', async (request: FastifyRequest<{ Params: IdParams }>, reply) => {
    const a = await acting(request, reply);
    if (!a) return;
    const answer = parseSupportReply(a.body);
    if (!answer) return sendError(reply, 400, 'invalid_ticket', `Escreva a resposta (até ${MAX_SUPPORT_MESSAGE} caracteres) e escolha uma situação válida.`);
    respond(reply, await replyToTicket({ actor: a.actor, requestId: request.id }, request.params.id, answer));
  });
  fastify.post('/api/admin/support/:id/status', async (request: FastifyRequest<{ Params: IdParams }>, reply) => {
    const a = await acting(request, reply);
    if (!a) return;
    if (!isSupportStatus(a.body.status)) return sendError(reply, 400, 'invalid_ticket', 'Escolha uma situação válida.');
    respond(reply, await setTicketStatus({ actor: a.actor, requestId: request.id }, request.params.id, a.body.status));
  });

  // Overcord's own account and its announcements (modules/official)
  fastify.get('/api/admin/official', (request, reply) => reading(request, reply, async () => ({
    account: await getOfficialAccount(), announcements: await listAnnouncements(),
  })));
  fastify.post('/api/admin/official', async (request, reply) => {
    const a = await acting(request, reply);
    if (!a) return;
    respondOfficial(reply, await createOfficialAccount({ actor: a.actor, requestId: request.id }, {
      username: String(a.body.username ?? ''), displayName: String(a.body.displayName ?? ''),
    }));
  });
  fastify.patch('/api/admin/official', async (request, reply) => {
    const a = await acting(request, reply);
    if (!a) return;
    respondOfficial(reply, await updateOfficialProfile({ actor: a.actor, requestId: request.id }, {
      displayName: a.body.displayName, bio: a.body.bio, avatarColor: a.body.avatarColor,
      // only clearing goes through here; a new photo or banner is an upload below
      avatar: a.body.avatar === '' ? '' : undefined,
      banner: a.body.banner === '' ? '' : undefined,
    }));
  });
  fastify.register(async (scoped) => {
    scoped.addContentTypeParser('*', { parseAs: 'buffer' }, (_req, payload, done) => done(null, payload));
    scoped.post('/api/admin/official/avatar', { bodyLimit: config.MAX_AVATAR_BYTES }, async (request, reply) => {
      const a = await acting(request, reply);
      if (!a) return;
      const official = await findOfficialUser();
      if (!official) return sendError(reply, 409, 'no_official_account', 'Crie a conta oficial primeiro.');
      const buffer = request.body as Buffer;
      if (!Buffer.isBuffer(buffer) || buffer.length === 0) return sendError(reply, 400, 'empty_file', 'Arquivo vazio.');
      if (!(await hasRoomFor(buffer.length))) return sendError(reply, 400, 'storage_full', 'Armazenamento cheio. Tente novamente mais tarde.');
      let stored;
      try {
        // stored as sent: the panel offers no crop, and a square picture is asked for
        stored = await encodeAndStoreProfileImage(buffer, official.id);
      } catch (err) {
        if (err instanceof ProfileImageProcessingError) return err.code === 'image_too_large' ? sendError(reply, 413, 'image_too_large', err.message) : sendError(reply, 400, 'crop_failed', err.message);
        throw err;
      }
      const result = await updateOfficialProfile({ actor: a.actor, requestId: request.id }, { avatar: stored.avatar });
      respondOfficial(reply, result);
    });
    // `?crop=left,top,width,height` in the picture's pixels, the 16:9 frame the panel showed
    scoped.post<{ Querystring: { crop?: string } }>('/api/admin/official/banner', { bodyLimit: config.MAX_AVATAR_BYTES }, async (request, reply) => {
      const a = await acting(request, reply);
      if (!a) return;
      const official = await findOfficialUser();
      if (!official) return sendError(reply, 409, 'no_official_account', 'Crie a conta oficial primeiro.');
      const crop = parseCropParam(request.query.crop);
      if (!crop) return sendError(reply, 400, 'invalid_crop', 'Escolha o recorte do banner.');
      const buffer = request.body as Buffer;
      if (!Buffer.isBuffer(buffer) || buffer.length === 0) return sendError(reply, 400, 'empty_file', 'Arquivo vazio.');
      if (!(await hasRoomFor(buffer.length))) return sendError(reply, 400, 'storage_full', 'Armazenamento cheio. Tente novamente mais tarde.');
      let stored;
      try {
        stored = await encodeAndStoreProfileImage(buffer, official.id, crop);
      } catch (err) {
        if (err instanceof ProfileImageProcessingError) return err.code === 'image_too_large' ? sendError(reply, 413, 'image_too_large', err.message) : sendError(reply, 400, err.code, err.message);
        throw err;
      }
      const result = await updateOfficialProfile({ actor: a.actor, requestId: request.id }, { banner: { banner: stored.avatar, poster: stored.avatarPoster ?? '' } });
      respondOfficial(reply, result);
    });
  });
  fastify.post('/api/admin/official/announcements', async (request, reply) => {
    const a = await acting(request, reply);
    if (!a) return;
    const result = await createAnnouncement({ actor: a.actor, requestId: request.id }, String(a.body.text ?? ''));
    if (result.code === 'ok') return sendJson(reply, 201, { id: result.id });
    if (result.code === 'no_official_account') return sendError(reply, 409, 'no_official_account', 'Crie a conta oficial primeiro.');
    if (result.code === 'invalid_message') return sendError(reply, 400, 'invalid_message', `Escreva o anúncio (até ${config.MAX_CHAT_LEN} caracteres).`);
    respond(reply, { code: result.code });
  });

  fastify.get('/api/admin/system', async (request, reply) => {
    if (!(await requireAdmin(request, reply))) return;
    sendJson(reply, 200, await getSystemInfo());
  });

  fastify.get('/api/admin/call-metrics', async (request, reply) => {
    if (!(await requireAdmin(request, reply))) return;
    sendJson(reply, 200, await getAdminCallMetrics());
  });

  fastify.get('/api/admin/connections', async (request, reply) => {
    if (!(await requireAdmin(request, reply))) return;
    sendJson(reply, 200, await getAdminConnectionsOverview());
  });

  fastify.get('/api/admin/insights', async (request, reply) => {
    if (!(await requireAdmin(request, reply))) return;
    sendJson(reply, 200, await getAdminInsights());
  });
  // A dry run only reports and needs no justification; deleting files does.
  fastify.post('/api/admin/system/sweep-orphans', async (request, reply) => {
    const body = request.body == null ? {} : jsonBody(request.body);
    if (body.dryRun !== false) {
      const actor = await requireAdmin(request, reply);
      if (!actor) return;
      return runSweep(reply, { dryRun: true, actor, requestId: request.id });
    }
    const m = await mutating(request, reply);
    if (!m) return;
    await runSweep(reply, { dryRun: false, actor: m.actor, requestId: request.id, reason: m.reason });
  });

  // A full backup: the page's numbers, a one-time link and the ZIP it streams. See backupDownload.ts. The ZIP holds
  // every account and message, so the link needs a reason, the password and the second factor, like the role changes.
  fastify.get('/api/admin/backup', (request, reply) => reading(request, reply, () => getBackupInfo()));
  // Checked before a code is sent and again before it is spent, so a refusal never wastes one.
  const backupRefusal = async (reply: FastifyReply): Promise<boolean> => {
    if (!(await pgDumpAvailable())) {
      sendError(reply, 503, 'backup_unavailable', 'O servidor não tem o pg_dump instalado; não é possível gerar o backup.');
      return true;
    }
    if (backupRunning()) {
      sendError(reply, 409, 'backup_running', 'Outro backup está sendo baixado. Espere ele terminar.');
      return true;
    }
    return false;
  };
  fastify.post('/api/admin/backup/download/request', async (request, reply) => {
    const m = await mutating(request, reply);
    if (!m || await backupRefusal(reply)) return;
    await sendStepUpCode(reply, m, 'admin_backup', stepUpScope(m, 'backup', ''));
  });
  fastify.post('/api/admin/backup/download', async (request, reply) => {
    const m = await mutating(request, reply);
    if (!m || await backupRefusal(reply)) return;
    if (!await verifyStepUp(request, reply, m, 'admin_backup', stepUpScope(m, 'backup', ''))) return;
    const issued = issueDownloadToken(m.actor, m.reason);
    if (issued.code === 'busy') return sendError(reply, 409, 'backup_running', 'Outro backup está sendo baixado. Espere ele terminar.');
    sendJson(reply, 200, { url: `/api/admin/backup/download/${issued.token}`, expiresAt: issued.expiresAt.toISOString() });
  });
  // the ZIP is not compressible (its entries are stored as they are) and its size is unknown until the end
  fastify.get<{ Params: { token: string } }>('/api/admin/backup/download/:token', { compress: false }, handleBackupDownload);

  fastify.get('/api/admin/audit', (request: FastifyRequest<{ Querystring: Query }>, reply) => reading(request, reply, () => {
    const { actor, targetType, targetId, action, from, to, cursor } = request.query;
    return listAudit({ actor, targetType, targetId, action, from, to }, cursor);
  }));
}
