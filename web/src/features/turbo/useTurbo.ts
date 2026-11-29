import { useCallback, useSyncExternalStore } from 'react';
import { useRoom } from '@/state/RoomContext';
import { serverNow } from '@/features/activity/serverClock';

/** What a page needs to know about the account's Turbo. Only for showing what is locked: the server
 * checks every limit on its own, so a page that is wrong here only shows the wrong lock. */
export interface TurboState {
  active: boolean;
  /** until when it lasts, null without Turbo */
  until: Date | null;
}

// setTimeout fires at once past about 24.8 days; a longer wait re-arms in steps
const MAX_TIMER_MS = 2 ** 31 - 1;

/** Whether `untilMs` is still ahead on the server's clock, re-read once at the moment it passes, so a
 * page that stays open locks again when the Turbo ends without waiting for the server to say so. */
function subscribeUntil(untilMs: number | null, onChange: () => void): () => void {
  if (untilMs === null) return () => {};
  let timer: ReturnType<typeof setTimeout> | undefined;
  const arm = () => {
    const left = untilMs - serverNow();
    if (left <= 0) { onChange(); return; }
    timer = setTimeout(arm, Math.min(left, MAX_TIMER_MS));
  };
  arm();
  return () => clearTimeout(timer);
}

function parseUntil(until: string | null): number | null {
  const parsed = until === null ? Number.NaN : Date.parse(until);
  return Number.isFinite(parsed) ? parsed : null;
}

/** Whether a Turbo lasting until `until` (`welcome.turbo.until`) is on now, turning false the moment it
 * ends. For the room provider, which holds the value before any page can read it from the room. */
export function useTurboActiveFor(until: string | null): boolean {
  const untilMs = parseUntil(until);
  // memoized by hand: RoomProvider calls this, and the compiler leaves RoomProvider alone, so a new
  // subscribe on every room event would clear and re-arm the expiry timer each time
  const subscribe = useCallback((onChange: () => void) => subscribeUntil(untilMs, onChange), [untilMs]);
  const getSnapshot = useCallback(() => untilMs !== null && untilMs > serverNow(), [untilMs]);
  return useSyncExternalStore(subscribe, getSnapshot);
}

export function useTurbo(): TurboState {
  const { turboUntil } = useRoom('turboUntil');
  const active = useTurboActiveFor(turboUntil);
  const untilMs = parseUntil(turboUntil);
  return { active, until: active && untilMs !== null ? new Date(untilMs) : null };
}

export function useHasTurbo(): boolean {
  return useTurbo().active;
}
