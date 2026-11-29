import type { Activity } from '@/shared/types/protocol';

export const ACTIVITY_VERB: Record<Activity['kind'], string> = { playing: 'Jogando', using: 'Usando' };

/** "Jogando osu!" */
export function activityLine(activity: Pick<Activity, 'kind' | 'name'>): string {
  return `${ACTIVITY_VERB[activity.kind]} ${activity.name}`;
}
