import { apiFetch } from '@/shared/api/api';
import { createResourceCache, useResource } from '@/shared/lib/resourceCache';

export type FeedbackCategory = 'idea' | 'problem' | 'other';
export type FeedbackStatus = 'open' | 'reviewing' | 'approved' | 'declined';

/** One of the account's own feedback, as the server shows it to its author (modules/feedback). */
export interface OwnFeedback {
  id: string;
  category: FeedbackCategory;
  title: string;
  body: string;
  status: FeedbackStatus;
  /** the team's answer, '' for none */
  response: string;
  respondedAt: string | null;
  createdAt: string;
  /** the team changed it since the author last opened this page */
  unseen: boolean;
}

// the server's limits (modules/feedback/feedbackPolicy.ts)
export const FEEDBACK_TITLE_MIN = 3;
export const FEEDBACK_TITLE_MAX = 100;
export const FEEDBACK_BODY_MIN = 10;
export const FEEDBACK_BODY_MAX = 2000;

const MINE = 'mine';

/** The account's feedback, shared by the sidebar's dot and the page. Cleared on sign-out with every other cache. */
const cache = createResourceCache<OwnFeedback[]>(async (_key, signal) => {
  const { items } = await apiFetch<{ items: OwnFeedback[] }>('/api/feedback', { signal });
  return items;
}, { max: 1 });

export function useMyFeedback() {
  return useResource(cache, MINE);
}

/** Read again: the server said it changed (`feedback-updated`), in this tab or another. */
export function reloadMyFeedback(): void {
  void cache.load(MINE, Symbol('feedback-updated')).catch(() => {});
}

export async function sendFeedback(input: { category: FeedbackCategory; title: string; body: string }): Promise<OwnFeedback> {
  const { item } = await apiFetch<{ item: OwnFeedback }>('/api/feedback', { method: 'POST', body: JSON.stringify(input) });
  const current = cache.peek(MINE)?.value ?? [];
  cache.set(MINE, [item, ...current.filter((other) => other.id !== item.id)]);
  return item;
}

/** Everything the team changed until now counts as read; the dot goes at once. */
export async function markMyFeedbackSeen(): Promise<void> {
  const current = cache.peek(MINE)?.value;
  if (!current?.some((item) => item.unseen)) return;
  cache.set(MINE, current.map((item) => (item.unseen ? { ...item, unseen: false } : item)), { local: true });
  await apiFetch('/api/feedback/seen', { method: 'POST' }).catch(() => reloadMyFeedback());
}

/** Whether the team answered or moved something the author has not looked at yet. */
export function useFeedbackNews(): boolean {
  const { value } = useMyFeedback();
  return !!value?.some((item) => item.unseen);
}
