import { and, asc, desc, eq, gt, isNull, lte, ne, sql } from 'drizzle-orm';
import { db } from '../../db/client.js';
import { announcementDeliveries, announcements, conversations, messages, users } from '../../db/schema.js';
import { config } from '../../config/env.js';
import { getOrCreateDirect } from '../conversations/conversationsRepository.js';
import { announceStoredMessage } from '../messages/messages.js';
import { queueChatPush } from '../notifications/pushQueue.js';
import { participants } from '../presence/participants.js';
import { refreshKnownPeers } from '../presence/knownPeers.js';
import { recordAudit, type AuditActor } from '../admin/auditLog.js';
import { lockActingAdmin } from '../admin/adminActor.js';
import { logger } from '../../lib/logger.js';
import { findOfficialUser } from './officialAccount.js';

const log = logger.child({ component: 'announcements' });

// An announcement is one message from the official account in its DM with every active account, the way
// Discord's system account writes to everyone. Each copy is claimed in announcement_deliveries in the
// same transaction that writes it, so a delivery that stops halfway (a restart) resumes where it was and
// never writes twice. Accounts created after the announcement do not get it.

const BATCH_SIZE = 50;

export interface AnnouncementRow {
  id: string;
  text: string;
  author: string | null;
  audienceCount: number;
  deliveredCount: number;
  createdAt: string;
  finishedAt: string | null;
}

export async function listAnnouncements(): Promise<AnnouncementRow[]> {
  const rows = await db.select({
    item: announcements,
    author: sql<string | null>`(select u.username from users u where u.id = ${announcements.authorId})`,
    delivered: sql<number>`(select count(*)::int from announcement_deliveries d where d.announcement_id = ${announcements.id})`,
  }).from(announcements).orderBy(desc(announcements.createdAt)).limit(50);
  return rows.map((r) => ({
    id: r.item.id, text: r.item.text, author: r.author, audienceCount: r.item.audienceCount, deliveredCount: r.delivered,
    createdAt: r.item.createdAt.toISOString(), finishedAt: r.item.finishedAt ? r.item.finishedAt.toISOString() : null,
  }));
}

/** Who an announcement reaches: active accounts that existed when it was sent, never the official one. */
const audienceOf = (createdAt: Date) => and(eq(users.status, 'active'), eq(users.official, false), lte(users.createdAt, createdAt));

export type AnnounceResult = { code: 'ok'; id: string } | { code: 'forbidden' | 'no_official_account' | 'invalid_message' };

export async function createAnnouncement(ctx: { actor: AuditActor; requestId: string }, rawText: string): Promise<AnnounceResult> {
  const text = rawText.replace(/\r\n?/g, '\n').trim();
  if (!text || text.length > config.MAX_CHAT_LEN) return { code: 'invalid_message' };
  const official = await findOfficialUser();
  if (!official || official.status !== 'active') return { code: 'no_official_account' };
  const result = await db.transaction(async (tx): Promise<AnnounceResult> => {
    if (!(await lockActingAdmin(tx, ctx.actor.id))) return { code: 'forbidden' };
    const now = new Date();
    const [{ count }] = await tx.select({ count: sql<number>`count(*)::int` }).from(users).where(audienceOf(now)) as [{ count: number }];
    const [row] = await tx.insert(announcements).values({ authorId: ctx.actor.id, text, audienceCount: count, createdAt: now }).returning({ id: announcements.id });
    await recordAudit({
      actor: ctx.actor, action: 'official.announce', targetType: 'user', targetId: official.id, targetLabel: official.username,
      detail: { announcementId: row!.id, audience: count }, requestId: ctx.requestId,
    }, tx);
    return { code: 'ok', id: row!.id };
  });
  if (result.code === 'ok') void runDeliveries();
  return result;
}

/** Writes one account's copy. Null when it was already delivered (by an earlier run). */
async function deliverTo(announcement: typeof announcements.$inferSelect, officialId: string, userId: string): Promise<number | null> {
  return db.transaction(async (tx) => {
    const [claim] = await tx.insert(announcementDeliveries).values({ announcementId: announcement.id, userId })
      .onConflictDoNothing().returning({ userId: announcementDeliveries.userId });
    if (!claim) return null;
    const { conversation } = await getOrCreateDirect(officialId, userId, officialId, tx);
    const [message] = await tx.insert(messages).values({ conversationId: conversation.id, authorId: officialId, text: announcement.text })
      .returning({ id: messages.id, createdAt: messages.createdAt });
    // the DM has history from this commit on: known peers count only DMs with history, so the
    // introduction below finds the official account, and a delivery cut short still leaves a DM that shows
    await tx.update(conversations).set({ lastMessageAt: message!.createdAt, lastActivityAt: message!.createdAt }).where(eq(conversations.id, conversation.id));
    await tx.update(announcementDeliveries).set({ messageId: message!.id })
      .where(and(eq(announcementDeliveries.announcementId, announcement.id), eq(announcementDeliveries.userId, userId)));
    await queueChatPush(tx, { id: message!.id, conversationId: conversation.id, authorId: officialId });
    return message!.id;
  });
}

/** Online tabs that have never seen the official account learn its profile before its DM arrives. */
async function introduceOfficial(userId: string, officialId: string): Promise<void> {
  for (const p of participants.values()) {
    if (p.userId === userId && !p.knownPeerIds.has(officialId)) {
      await refreshKnownPeers([userId]);
      return;
    }
  }
}

async function deliverAnnouncement(announcement: typeof announcements.$inferSelect): Promise<void> {
  const official = await findOfficialUser();
  if (!official) return;
  let after = '';
  let failed = false;
  for (;;) {
    const batch = await db.select({ id: users.id }).from(users)
      .leftJoin(announcementDeliveries, and(eq(announcementDeliveries.announcementId, announcement.id), eq(announcementDeliveries.userId, users.id)))
      .where(and(audienceOf(announcement.createdAt), ne(users.id, official.id), isNull(announcementDeliveries.userId), gt(users.id, after)))
      .orderBy(asc(users.id)).limit(BATCH_SIZE);
    if (!batch.length) break;
    for (const { id: userId } of batch) {
      try {
        const messageId = await deliverTo(announcement, official.id, userId);
        if (messageId === null) continue;
        await introduceOfficial(userId, official.id);
        await announceStoredMessage(messageId);
      } catch (err) {
        // one account's failure must not hold back everyone after it; left unfinished, the next run
        // (the next announcement or a restart) retries it
        failed = true;
        log.error('failed to deliver an announcement', err, { announcementId: announcement.id, userId });
      }
    }
    after = batch[batch.length - 1]!.id;
  }
  if (!failed) await db.update(announcements).set({ finishedAt: new Date() }).where(eq(announcements.id, announcement.id));
}

let running: Promise<void> | null = null;
let again = false;

/** Delivers every unfinished announcement, oldest first. One run at a time; a call during a run makes
 * it look again when it ends. Also called at startup, to finish what a restart interrupted. */
export function runDeliveries(): Promise<void> {
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    do {
      again = false;
      const pending = await db.select().from(announcements).where(isNull(announcements.finishedAt)).orderBy(asc(announcements.createdAt));
      for (const announcement of pending) await deliverAnnouncement(announcement);
    } while (again);
  })().catch((err) => log.error('announcement delivery stopped', err)).finally(() => { running = null; });
  return running;
}
