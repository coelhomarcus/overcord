let offsetMs = 0;

// under this, the difference is the network's delay, not a wrong clock: timers do not jump on every reconnect
const DRIFT_MS = 1_000;

/** Takes the server's clock from a `welcome`; absent from servers before protocol 27, which leaves it as it was. */
export function syncServerClock(serverTime: number | undefined, now = Date.now()): void {
  if (typeof serverTime !== 'number' || !Number.isFinite(serverTime)) return;
  const next = serverTime - now;
  if (Math.abs(next - offsetMs) < DRIFT_MS) return;
  offsetMs = next;
}

/** The server's clock right now, for code that runs outside render (a timer, a store's snapshot). */
export function serverNow(now = Date.now()): number {
  return now + offsetMs;
}
