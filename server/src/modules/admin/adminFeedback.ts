import { and, desc, eq, sql } from 'drizzle-orm';
import { db } from '../../db/client.js';
import { feedback } from '../../db/schema.js';
import { SOCIAL_PAGE_SIZE, decodeTimeCursor, encodeTimeCursor } from '../friendships/cursor.js';
import { FEEDBACK_CATEGORIES, FEEDBACK_STATUSES, type FeedbackReview } from '../feedback/feedbackPolicy.js';
import { sendToAccount } from '../presence/knownPeers.js';
import { listAudit, recordAudit, type AuditActor } from './auditLog.js';
import { lockActingAdmin } from './adminActor.js';

const createdAtIso = sql<string>`to_char(${feedback.createdAt} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`;
const authorName = sql<string | null>`(select u.username from users u where u.id = ${feedback.userId})`;
const responderName = sql<string | null>`(select u.username from users u where u.id = ${feedback.respondedBy})`;

export interface AdminFeedbackRow {
  id: string; category: string; title: string; status: string; author: string | null; authorId: string;
  answered: boolean; createdAt: string;
}

const listSelect = { item: feedback, ts: createdAtIso, author: authorName, responder: responderName };
type Selected = { item: typeof feedback.$inferSelect; ts: string; author: string | null; responder: string | null };

function toRow(r: Selected): AdminFeedbackRow {
  return {
    id: r.item.id, category: r.item.category, title: r.item.title, status: r.item.status, author: r.author,
    authorId: r.item.userId, answered: r.item.response !== '', createdAt: r.ts,
  };
}

export async function listAdminFeedback(filters: { status?: string; category?: string }, cursorRaw?: string): Promise<{ items: AdminFeedbackRow[]; nextCursor: string | null } | 'invalid_cursor'> {
  const cursor = cursorRaw ? decodeTimeCursor(cursorRaw) : null;
  if (cursorRaw && !cursor) return 'invalid_cursor';
  const rows = await db.select(listSelect).from(feedback)
    .where(and(
      filters.status && (FEEDBACK_STATUSES as readonly string[]).includes(filters.status) ? eq(feedback.status, filters.status as typeof feedback.$inferSelect.status) : undefined,
      filters.category && (FEEDBACK_CATEGORIES as readonly string[]).includes(filters.category) ? eq(feedback.category, filters.category as typeof feedback.$inferSelect.category) : undefined,
      cursor ? sql`(${feedback.createdAt}, ${feedback.id}) < (${cursor.ts}::timestamptz, ${cursor.id}::uuid)` : undefined,
    ))
    .orderBy(desc(feedback.createdAt), desc(feedback.id))
    .limit(SOCIAL_PAGE_SIZE + 1);
  const page = rows.slice(0, SOCIAL_PAGE_SIZE);
  const last = page[page.length - 1];
  return { items: page.map(toRow), nextCursor: rows.length > SOCIAL_PAGE_SIZE && last ? encodeTimeCursor(last.ts, last.item.id) : null };
}

export async function getAdminFeedback(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [row] = await db.select(listSelect).from(feedback).where(eq(feedback.id, id)).limit(1);
  if (!row) return null;
  const history = await listAudit({ targetType: 'feedback', targetId: id });
  return {
    feedback: {
      ...toRow(row), body: row.item.body, response: row.item.response, responder: row.responder,
      respondedAt: row.item.respondedAt ? row.item.respondedAt.toISOString() : null,
    },
    history: history === 'invalid_cursor' ? [] : history.items,
  };
}

export type FeedbackActionResult = { code: 'ok' } | { code: 'not_found' | 'forbidden' };

/** Sets the status and the answer its author reads. A changed answer is signed by this admin (shown to
 * the team only); the author's app is told so it can point out the news. */
export async function reviewFeedback(ctx: { actor: AuditActor; requestId: string }, id: string, review: FeedbackReview): Promise<FeedbackActionResult> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return { code: 'not_found' };
  const outcome = await db.transaction(async (tx): Promise<{ code: 'ok'; userId: string } | { code: 'not_found' | 'forbidden' }> => {
    if (!(await lockActingAdmin(tx, ctx.actor.id))) return { code: 'forbidden' };
    const [current] = await tx.select().from(feedback).where(eq(feedback.id, id)).for('update').limit(1);
    if (!current) return { code: 'not_found' };
    const answerChanged = review.response !== current.response;
    if (!answerChanged && review.status === current.status) return { code: 'ok', userId: current.userId };
    const now = new Date();
    await tx.update(feedback).set({
      status: review.status, response: review.response, teamUpdatedAt: now,
      ...(answerChanged ? { respondedBy: review.response ? ctx.actor.id : null, respondedAt: review.response ? now : null } : {}),
    }).where(eq(feedback.id, id));
    await recordAudit({
      actor: ctx.actor, action: 'feedback.review', targetType: 'feedback', targetId: id, targetLabel: current.title,
      detail: { from: current.status, to: review.status, answered: answerChanged ? review.response !== '' : undefined }, requestId: ctx.requestId,
    }, tx);
    return { code: 'ok', userId: current.userId };
  });
  if (outcome.code !== 'ok') return outcome;
  sendToAccount(outcome.userId, { t: 'feedback-updated' });
  return { code: 'ok' };
}
