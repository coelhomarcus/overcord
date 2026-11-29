import { useOptionalRoomSelector } from '@/state/RoomContext';
import { useTurboActiveFor } from './useTurbo';

/** Whether an emoji, sticker or sound of `expressionServerId` is locked here: without Turbo, a server's
 * expressions go only in its own conversations and calls, so none in a DM. `serverId` is the
 * conversation's (or call's) server, null for a DM or a DM call; undefined where no conversation
 * applies, which locks nothing. The server applies the same rule on its own (canUseForeignExpressions). */
export function useExpressionLock(serverId: string | null | undefined): (expressionServerId: string) => boolean {
  const until = useOptionalRoomSelector((room) => room.turboUntil) ?? null;
  const turbo = useTurboActiveFor(until);
  return (expressionServerId) => serverId !== undefined && !turbo && expressionServerId !== serverId;
}
