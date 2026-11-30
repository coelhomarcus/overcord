import { and, asc, desc, eq, sql } from 'drizzle-orm';
import { db } from '../../db/client.js';
import { supportMessages, supportTickets } from '../../db/schema.js';
import { SOCIAL_PAGE_SIZE, decodeTimeCursor, encodeTimeCursor } from '../friendships/cursor.js';
import { isSupportCategory, isSupportStatus, type SupportReply, type SupportStatus } from '../support/supportPolicy.js';
import { TICKET_MESSAGE_LIMIT } from '../support/supportRepository.js';
import { notifySupportUpdated } from '../support/support.js';
import { listAudit, recordAudit, type AuditActor } from './auditLog.js';
import { lockActingAdmin } from './adminActor.js';
import type { Tx } from '../users/userPairLock.js';

const activityIso = sql<string>`to_char(${supportTickets.lastMessageAt} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`;
const authorName = sql<string | null>`(select u.username from users u where u.id = ${supportTickets.userId})`;
// spelled out: drizzle writes a bare "id" here, which the subquery would read as its own message's id
const messageCount = sql<number>`(select count(*)::int from support_messages m where m.ticket_id = support_tickets.id)`;
// whether the last word is the team's: a ticket whose last message is its author's waits for an answer
const lastFromTeam = sql<boolean>`coalesce((select m.from_team from support_messages m where m.ticket_id = support_tickets.id order by m.created_at desc, m.id desc limit 1), false)`;

export interface AdminSupportRow {
  id: string; category: string; subject: string; status: string; author: string | null; authorId: string;
  messageCount: number; lastFromTeam: boolean; lastMessageAt: string; createdAt: string;
}

const listSelect = { item: supportTickets, ts: activityIso, author: authorName, count: messageCount, lastFromTeam };
type Selected = { item: typeof supportTickets.$inferSelect; ts: string; author: string | null; count: number; lastFromTeam: boolean };

function toRow(r: Selected): AdminSupportRow {
  return {
    id: r.item.id, category: r.item.category, subject: r.item.subject, status: r.item.status, author: r.author,
    authorId: r.item.userId, messageCount: r.count, lastFromTeam: r.lastFromTeam, lastMessageAt: r.ts,
    createdAt: r.item.createdAt.toISOString(),
  };
}

const isUuid = (id: string) => /^[0-9a-f-]{36}$/i.test(id);

/** The queue, the ticket with the most recent message first. */
export async function listAdminSupport(filters: { status?: string; category?: string }, cursorRaw?: string): Promise<{ items: AdminSupportRow[]; nextCursor: string | null } | 'invalid_cursor'> {
  const cursor = cursorRaw ? decodeTimeCursor(cursorRaw) : null;
  if (cursorRaw && !cursor) return 'invalid_cursor';
  const rows = await db.select(listSelect).from(supportTickets)
    .where(and(
      isSupportStatus(filters.status) ? eq(supportTickets.status, filters.status) : undefined,
      isSupportCategory(filters.category) ? eq(supportTickets.category, filters.category) : undefined,
      cursor ? sql`(${supportTickets.lastMessageAt}, ${supportTickets.id}) < (${cursor.ts}::timestamptz, ${cursor.id}::uuid)` : undefined,
    ))
    .orderBy(desc(supportTickets.lastMessageAt), desc(supportTickets.id))
    .limit(SOCIAL_PAGE_SIZE + 1);
  const page = rows.slice(0, SOCIAL_PAGE_SIZE);
  const last = page[page.length - 1];
  return { items: page.map(toRow), nextCursor: rows.length > SOCIAL_PAGE_SIZE && last ? encodeTimeCursor(last.ts, last.item.id) : null };
}

export interface AdminSupportMessage { id: string; fromTeam: boolean; author: string | null; body: string; createdAt: string }

export async function getAdminSupportTicket(id: string) {
  if (!isUuid(id)) return null;
  const [row] = await db.select(listSelect).from(supportTickets).where(eq(supportTickets.id, id)).limit(1);
  if (!row) return null;
  const messages = await db.select({
    message: supportMessages,
    author: sql<string | null>`(select u.username from users u where u.id = ${supportMessages.authorId})`,
  }).from(supportMessages).where(eq(supportMessages.ticketId, id))
    .orderBy(asc(supportMessages.createdAt), asc(supportMessages.id)).limit(TICKET_MESSAGE_LIMIT);
  const history = await listAudit({ targetType: 'support', targetId: id });
  return {
    ticket: toRow(row),
    messages: messages.map(({ message, author }): AdminSupportMessage => ({
      id: message.id, fromTeam: message.fromTeam, author, body: message.body, createdAt: message.createdAt.toISOString(),
    })),
    history: history === 'invalid_cursor' ? [] : history.items,
  };
}

export type SupportActionResult = { code: 'ok' } | { code: 'not_found' | 'forbidden' };

/** Runs `change` on the ticket locked by an admin still active, then tells its author's tabs. */
async function withTicket(actorId: string, id: string, change: (tx: Tx, current: typeof supportTickets.$inferSelect) => Promise<void>): Promise<SupportActionResult> {
  if (!isUuid(id)) return { code: 'not_found' };
  const outcome = await db.transaction(async (tx): Promise<{ code: 'ok'; userId: string } | { code: 'not_found' | 'forbidden' }> => {
    if (!(await lockActingAdmin(tx, actorId))) return { code: 'forbidden' };
    const [current] = await tx.select().from(supportTickets).where(eq(supportTickets.id, id)).for('update').limit(1);
    if (!current) return { code: 'not_found' };
    await change(tx, current);
    return { code: 'ok', userId: current.userId };
  });
  if (outcome.code !== 'ok') return outcome;
  notifySupportUpdated(outcome.userId, id);
  return { code: 'ok' };
}

/** An answer from the team, signed by this admin (shown to the team only), and the status it leaves. */
export function replyToTicket(ctx: { actor: AuditActor; requestId: string }, id: string, reply: SupportReply): Promise<SupportActionResult> {
  return withTicket(ctx.actor.id, id, async (tx, current) => {
    const [message] = await tx.insert(supportMessages).values({ ticketId: id, authorId: ctx.actor.id, fromTeam: true, body: reply.body }).returning();
    await tx.update(supportTickets).set({ status: reply.status, lastMessageAt: message!.createdAt, teamUpdatedAt: message!.createdAt }).where(eq(supportTickets.id, id));
    await recordAudit({
      actor: ctx.actor, action: 'support.reply', targetType: 'support', targetId: id, targetLabel: current.subject,
      detail: { from: current.status, to: reply.status }, requestId: ctx.requestId,
    }, tx);
  });
}

/** Only the status, without a message: a ticket solved elsewhere, or taken up. */
export function setTicketStatus(ctx: { actor: AuditActor; requestId: string }, id: string, status: SupportStatus): Promise<SupportActionResult> {
  return withTicket(ctx.actor.id, id, async (tx, current) => {
    if (current.status === status) return;
    await tx.update(supportTickets).set({ status, teamUpdatedAt: new Date() }).where(eq(supportTickets.id, id));
    await recordAudit({
      actor: ctx.actor, action: 'support.status', targetType: 'support', targetId: id, targetLabel: current.subject,
      detail: { from: current.status, to: status }, requestId: ctx.requestId,
    }, tx);
  });
}
