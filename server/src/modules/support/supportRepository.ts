import { and, asc, desc, eq, isNotNull, isNull, lt, or, sql } from 'drizzle-orm';
import { db } from '../../db/client.js';
import { supportMessages, supportTickets } from '../../db/schema.js';
import { hasUnseenUpdate, type SupportTicketInput } from './supportPolicy.js';

/** How many of an account's tickets the app lists: enough history, never an unbounded read. */
const OWN_TICKET_LIMIT = 100;
/** How many messages of one ticket are read: far more than any real conversation. */
export const TICKET_MESSAGE_LIMIT = 500;

type TicketRow = typeof supportTickets.$inferSelect;

/** A ticket as its author sees it in the list. */
export interface OwnTicket {
  id: string;
  category: string;
  subject: string;
  status: string;
  createdAt: string;
  lastMessageAt: string;
  /** the team answered or changed it since the author last read it */
  unseen: boolean;
}

/** One message as the ticket's author sees it: never which admin wrote it. */
export interface OwnTicketMessage { id: string; fromTeam: boolean; body: string; createdAt: string }

function toOwn(row: TicketRow): OwnTicket {
  return {
    id: row.id, category: row.category, subject: row.subject, status: row.status,
    createdAt: row.createdAt.toISOString(), lastMessageAt: row.lastMessageAt.toISOString(), unseen: hasUnseenUpdate(row),
  };
}

const isUuid = (id: string) => /^[0-9a-f-]{36}$/i.test(id);

/** Opens a ticket with its first message, in one transaction. */
export async function createTicket(userId: string, input: SupportTicketInput): Promise<OwnTicket> {
  return db.transaction(async (tx) => {
    const [ticket] = await tx.insert(supportTickets).values({ userId, category: input.category, subject: input.subject }).returning();
    await tx.insert(supportMessages).values({ ticketId: ticket!.id, authorId: userId, body: input.body, createdAt: ticket!.createdAt });
    return toOwn(ticket!);
  });
}

export async function listOwnTickets(userId: string): Promise<OwnTicket[]> {
  const rows = await db.select().from(supportTickets).where(eq(supportTickets.userId, userId))
    .orderBy(desc(supportTickets.lastMessageAt), desc(supportTickets.id)).limit(OWN_TICKET_LIMIT);
  return rows.map(toOwn);
}

/** The ticket and its conversation, oldest first; null when it is not this account's. */
export async function getOwnTicket(userId: string, id: string): Promise<{ ticket: OwnTicket; messages: OwnTicketMessage[] } | null> {
  if (!isUuid(id)) return null;
  const [row] = await db.select().from(supportTickets).where(and(eq(supportTickets.id, id), eq(supportTickets.userId, userId))).limit(1);
  if (!row) return null;
  const messages = await db.select().from(supportMessages).where(eq(supportMessages.ticketId, id))
    .orderBy(asc(supportMessages.createdAt), asc(supportMessages.id)).limit(TICKET_MESSAGE_LIMIT);
  return {
    ticket: toOwn(row),
    messages: messages.map((m) => ({ id: m.id, fromTeam: m.fromTeam, body: m.body, createdAt: m.createdAt.toISOString() })),
  };
}

/** The author wrote again. Whatever its state, the ticket goes back to the team, which reopens a resolved
 * one. Null when it is not this account's. */
export async function addOwnMessage(userId: string, id: string, body: string): Promise<OwnTicketMessage | null> {
  if (!isUuid(id)) return null;
  return db.transaction(async (tx) => {
    const [ticket] = await tx.select({ id: supportTickets.id }).from(supportTickets)
      .where(and(eq(supportTickets.id, id), eq(supportTickets.userId, userId))).for('update').limit(1);
    if (!ticket) return null;
    const [message] = await tx.insert(supportMessages).values({ ticketId: id, authorId: userId, body }).returning();
    await tx.update(supportTickets).set({ status: 'open', lastMessageAt: message!.createdAt }).where(eq(supportTickets.id, id));
    return { id: message!.id, fromTeam: false, body: message!.body, createdAt: message!.createdAt.toISOString() };
  });
}

/** The author read the ticket: everything the team changed until now counts as read. */
export async function markOwnTicketSeen(userId: string, id: string): Promise<boolean> {
  if (!isUuid(id)) return false;
  const rows = await db.update(supportTickets).set({ seenAt: new Date() })
    .where(and(
      eq(supportTickets.id, id),
      eq(supportTickets.userId, userId),
      isNotNull(supportTickets.teamUpdatedAt),
      or(isNull(supportTickets.seenAt), lt(supportTickets.seenAt, sql`${supportTickets.teamUpdatedAt}`)),
    ))
    .returning({ id: supportTickets.id });
  return rows.length > 0;
}
