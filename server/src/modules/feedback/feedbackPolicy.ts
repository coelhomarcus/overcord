// Pure rules for feedback: what a submission may contain and which states and answers the team may set.
// No DB here.

export const FEEDBACK_CATEGORIES = ['idea', 'problem', 'other'] as const;
export type FeedbackCategory = (typeof FEEDBACK_CATEGORIES)[number];

export const FEEDBACK_STATUSES = ['open', 'reviewing', 'approved', 'declined'] as const;
export type FeedbackStatus = (typeof FEEDBACK_STATUSES)[number];

export const MAX_FEEDBACK_TITLE = 100;
export const MAX_FEEDBACK_BODY = 2000;
export const MAX_FEEDBACK_RESPONSE = 2000;
const MIN_FEEDBACK_TITLE = 3;
const MIN_FEEDBACK_BODY = 10;

export interface FeedbackInput { category: FeedbackCategory; title: string; body: string }

const oneLine = (value: unknown) => String(value ?? '').replace(/\s+/g, ' ').trim();
const multiLine = (value: unknown) => String(value ?? '').replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();

export function isFeedbackStatus(value: unknown): value is FeedbackStatus {
  return typeof value === 'string' && (FEEDBACK_STATUSES as readonly string[]).includes(value);
}

/** Null when anything is missing, too short or too long: the form checks the same limits, so a refusal
 * here is a client that skipped them. */
export function parseFeedbackInput(body: Record<string, unknown>): FeedbackInput | null {
  const category = body.category;
  if (typeof category !== 'string' || !(FEEDBACK_CATEGORIES as readonly string[]).includes(category)) return null;
  const title = oneLine(body.title);
  const text = multiLine(body.body);
  if (title.length < MIN_FEEDBACK_TITLE || title.length > MAX_FEEDBACK_TITLE) return null;
  if (text.length < MIN_FEEDBACK_BODY || text.length > MAX_FEEDBACK_BODY) return null;
  return { category: category as FeedbackCategory, title, body: text };
}

export interface FeedbackReview { status: FeedbackStatus; response: string }

/** What an admin sets on a feedback: its status and the answer its author reads ('' for none). */
export function parseFeedbackReview(body: Record<string, unknown>): FeedbackReview | null {
  if (!isFeedbackStatus(body.status)) return null;
  const response = multiLine(body.response);
  if (response.length > MAX_FEEDBACK_RESPONSE) return null;
  return { status: body.status, response };
}

/** The author has news to read: the team changed it after the author last looked. */
export function hasUnseenUpdate(row: { teamUpdatedAt: Date | null; seenAt: Date | null }): boolean {
  return !!row.teamUpdatedAt && (!row.seenAt || row.seenAt < row.teamUpdatedAt);
}
