// Pure rules for support tickets: what opening one and replying may contain, which states the team may set
// and how a reply moves a ticket. No DB here.

const SUPPORT_CATEGORIES = ['question', 'problem', 'account', 'other'] as const;
export type SupportCategory = (typeof SUPPORT_CATEGORIES)[number];

/** `open` waits for the team, `in_progress` is being handled, `waiting_user` waits for the author and
 * `resolved` is done until either side writes again. */
const SUPPORT_STATUSES = ['open', 'in_progress', 'waiting_user', 'resolved'] as const;
export type SupportStatus = (typeof SUPPORT_STATUSES)[number];

export const MAX_SUPPORT_SUBJECT = 100;
export const MAX_SUPPORT_MESSAGE = 4000;
const MIN_SUPPORT_SUBJECT = 3;
const MIN_SUPPORT_FIRST_MESSAGE = 10;

export interface SupportTicketInput { category: SupportCategory; subject: string; body: string }
export interface SupportReply { body: string; status: SupportStatus }

const oneLine = (value: unknown) => String(value ?? '').replace(/\s+/g, ' ').trim();
const multiLine = (value: unknown) => String(value ?? '').replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();

export function isSupportStatus(value: unknown): value is SupportStatus {
  return typeof value === 'string' && (SUPPORT_STATUSES as readonly string[]).includes(value);
}

export function isSupportCategory(value: unknown): value is SupportCategory {
  return typeof value === 'string' && (SUPPORT_CATEGORIES as readonly string[]).includes(value);
}

/** Null when anything is missing, too short or too long: the form checks the same limits, so a refusal
 * here is a client that skipped them. */
export function parseSupportTicketInput(body: Record<string, unknown>): SupportTicketInput | null {
  if (!isSupportCategory(body.category)) return null;
  const subject = oneLine(body.subject);
  const text = multiLine(body.body);
  if (subject.length < MIN_SUPPORT_SUBJECT || subject.length > MAX_SUPPORT_SUBJECT) return null;
  if (text.length < MIN_SUPPORT_FIRST_MESSAGE || text.length > MAX_SUPPORT_MESSAGE) return null;
  return { category: body.category, subject, body: text };
}

/** A later message, from the author or the team: anything not empty, up to the limit. */
export function parseSupportMessage(value: unknown): string | null {
  const text = multiLine(value);
  return text.length > 0 && text.length <= MAX_SUPPORT_MESSAGE ? text : null;
}

/** What an admin sends: the answer and the status the ticket takes with it. Without a status, an answer
 * hands the ticket to its author. */
export function parseSupportReply(body: Record<string, unknown>): SupportReply | null {
  const text = parseSupportMessage(body.body);
  if (!text) return null;
  if (body.status === undefined) return { body: text, status: 'waiting_user' };
  return isSupportStatus(body.status) ? { body: text, status: body.status } : null;
}

/** The author has news to read: the team changed it after the author last looked. */
export function hasUnseenUpdate(row: { teamUpdatedAt: Date | null; seenAt: Date | null }): boolean {
  return !!row.teamUpdatedAt && (!row.seenAt || row.seenAt < row.teamUpdatedAt);
}
