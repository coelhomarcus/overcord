/** A run of messages from one side breaks after this long without writing. */
const RUN_GAP_MS = 7 * 60_000;

/** Whether a message continues the run of the one before it. */
export function continuesRun(previous: { fromTeam: boolean; author: string | null; createdAt: string } | undefined, message: { fromTeam: boolean; author: string | null; createdAt: string }): boolean {
  if (!previous || previous.fromTeam !== message.fromTeam || previous.author !== message.author) return false;
  return Date.parse(message.createdAt) - Date.parse(previous.createdAt) < RUN_GAP_MS;
}
