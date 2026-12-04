import { apiFetch } from '@/shared/api/api';

/** One game or app from someone's history (`GET /api/users/:userId/activity`). */
export interface ActivityHistoryItem {
  key: string;
  kind: 'playing' | 'using';
  name: string;
  icon: string | null;
  /** ISO time they were last seen with it */
  lastPlayedAt: string;
}

/** Every game and app kept for this account, hidden ones too, with the icons others see them with
 * (`GET /api/activity/history`): the icons of its activity settings. */
export function fetchOwnActivityHistory(signal?: AbortSignal): Promise<{ items: ActivityHistoryItem[] }> {
  return apiFetch('/api/activity/history', { signal });
}

/** What someone played or used lately, newest first; empty with `sharing: false` while they do not share it. */
export function fetchActivityHistory(userId: string, signal?: AbortSignal): Promise<{ sharing: boolean; items: ActivityHistoryItem[] }> {
  return apiFetch(`/api/users/${encodeURIComponent(userId)}/activity`, { signal });
}
