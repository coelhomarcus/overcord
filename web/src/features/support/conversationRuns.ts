/** A run of messages from one side breaks after this long without writing. */
const RUN_GAP_MS = 7 * 60_000;

/** Whether a message carries on the run of the one before it: same side, written soon after. */
export function continuesRun(previous: { fromTeam: boolean; createdAt: string } | undefined, message: { fromTeam: boolean; createdAt: string }): boolean {
  if (!previous || previous.fromTeam !== message.fromTeam) return false;
  return Date.parse(message.createdAt) - Date.parse(previous.createdAt) < RUN_GAP_MS;
}
