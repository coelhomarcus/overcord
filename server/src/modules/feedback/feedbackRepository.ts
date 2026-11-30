import { and, desc, eq, isNotNull, or, isNull, lt, sql } from 'drizzle-orm';
import { db } from '../../db/client.js';
import { feedback } from '../../db/schema.js';
import { hasUnseenUpdate, type FeedbackInput } from './feedbackPolicy.js';

/** How many of an account's feedback the app lists: enough history, never an unbounded read. */
const OWN_FEEDBACK_LIMIT = 100;

/** A feedback as its author sees it: never who on the team answered it. */
export interface OwnFeedback {
  id: string;
  category: string;
  title: string;
  body: string;
  status: string;
  response: string;
  respondedAt: string | null;
  createdAt: string;
  /** changed by the team since the author last opened their feedback */
  unseen: boolean;
}

function toOwn(row: typeof feedback.$inferSelect): OwnFeedback {
  return {
    id: row.id, category: row.category, title: row.title, body: row.body, status: row.status, response: row.response,
    respondedAt: row.respondedAt ? row.respondedAt.toISOString() : null, createdAt: row.createdAt.toISOString(),
    unseen: hasUnseenUpdate(row),
  };
}

export async function createFeedback(userId: string, input: FeedbackInput): Promise<OwnFeedback> {
  const [row] = await db.insert(feedback).values({ userId, ...input }).returning();
  return toOwn(row!);
}

export async function listOwnFeedback(userId: string): Promise<OwnFeedback[]> {
  const rows = await db.select().from(feedback).where(eq(feedback.userId, userId))
    .orderBy(desc(feedback.createdAt), desc(feedback.id)).limit(OWN_FEEDBACK_LIMIT);
  return rows.map(toOwn);
}

/** The author opened their feedback: everything the team changed until now counts as read. */
export async function markOwnFeedbackSeen(userId: string): Promise<number> {
  const now = new Date();
  const rows = await db.update(feedback).set({ seenAt: now })
    .where(and(
      eq(feedback.userId, userId),
      isNotNull(feedback.teamUpdatedAt),
      or(isNull(feedback.seenAt), lt(feedback.seenAt, sql`${feedback.teamUpdatedAt}`)),
    ))
    .returning({ id: feedback.id });
  return rows.length;
}
