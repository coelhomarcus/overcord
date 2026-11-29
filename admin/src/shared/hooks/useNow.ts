import { useSyncExternalStore } from 'react';

// One clock for every component that writes a relative time ("em 3 h", "2d atrás"): read through a
// subscription, so render stays pure, and ticking once a minute while anything shows it.
const TICK_MS = 60_000;
const listeners = new Set<() => void>();
let now = Date.now();
let timer: ReturnType<typeof setInterval> | undefined;

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!timer) {
    now = Date.now();
    timer = setInterval(() => {
      now = Date.now();
      for (const notify of listeners) notify();
    }, TICK_MS);
  }
  return () => {
    listeners.delete(listener);
    if (!listeners.size) { clearInterval(timer); timer = undefined; }
  };
}

/** The current time in ms, to the minute. */
export function useNow(): number {
  return useSyncExternalStore(subscribe, () => now);
}
