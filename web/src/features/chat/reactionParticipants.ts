import type { PublicUser, ReactionEmoji } from '@/shared/types/protocol';
import { LOCALE } from '@/shared/lib/locale';
import { plural } from '@/shared/lib/plural';

export interface ReactionParticipantsTarget {
  conversationId: string;
  msgId: number;
  /** Preselects a tab when the dialog was opened from a specific chip. */
  emoji?: ReactionEmoji;
}

// missing data isn't proof the account was removed — the user just hasn't
// loaded into allUsers yet
export function reactionParticipantName(userId: string, user: PublicUser | undefined, myUserId: string | null): string {
  if (userId === myUserId) return 'Você';
  return user?.displayName ?? 'Participante indisponível';
}

export function reactionParticipantNames(userIds: string[], allUsers: Map<string, PublicUser>, myUserId: string | null): string[] {
  return userIds.map((id) => reactionParticipantName(id, allUsers.get(id), myUserId));
}

const MAX_NAMED = 3;

const joinNames = (names: string[]): string => new Intl.ListFormat(LOCALE, { style: 'long', type: 'conjunction' }).format(names);

/** "Ana, Bia, Caio e mais 3": compact form for the chip's accessible name. */
export function summarizeReactionParticipants(names: string[]): string {
  if (names.length <= MAX_NAMED) return names.join(', ');
  return `${names.slice(0, MAX_NAMED).join(', ')} e mais ${names.length - MAX_NAMED}`;
}

/** "Ana, Bia e Caio reagiram" / "Você reagiu": the hover tooltip's sentence. */
export function reactionSummarySentence(names: string[]): string {
  if (!names.length) return '';
  if (names.length <= MAX_NAMED) return plural(names.length, `${joinNames(names)} reagiu`, `${joinNames(names)} reagiram`);
  return plural(names.length - MAX_NAMED, `${names.slice(0, MAX_NAMED).join(', ')} e mais ${names.length - MAX_NAMED} pessoa reagiram`, `${names.slice(0, MAX_NAMED).join(', ')} e mais ${names.length - MAX_NAMED} pessoas reagiram`);
}
