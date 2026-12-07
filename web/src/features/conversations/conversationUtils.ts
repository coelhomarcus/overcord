import { i18n as uiI18n } from '@/shared/i18n';
import type { Conversation, Participant, PublicUser } from '@/shared/types/protocol';

/** A DM whose other account was deleted. Its membership row went with the
 * account, so only this account is left in `memberIds` (a self-DM cannot
 * exist), and 'user-deleted' drops the id on a live client the same way. */
export function isDirectPeerDeleted(conversation: Conversation | null | undefined, meUserId: string | null): boolean {
  if (!conversation || conversation.type !== 'direct' || !meUserId) return false;
  return !conversation.memberIds.some((id) => id !== meUserId);
}

export function conversationTitle(conversation: Conversation | null | undefined, meUserId: string | null, users: Map<string, PublicUser>): string {
  if (!conversation) return uiI18n.t('conversations:chat');
  if (conversation.type !== 'direct') return conversation.title;
  if (isDirectPeerDeleted(conversation, meUserId)) return uiI18n.t('sharedUi:deletedUser');
  const other = directUser(conversation, meUserId, users);
  return other?.displayName || other?.username || uiI18n.t('conversations:directTalk');
}

export const APP_TITLE = 'Overcord';

/** The browser tab title for the conversation on screen: a friend by
 * handle, a channel as `#name | Server`. With none open it is just the app name. */
export function conversationDocumentTitle(conversation: Conversation | null | undefined, meUserId: string | null, users: Map<string, PublicUser>, serverName?: string): string {
  if (!conversation) return APP_TITLE;
  if (conversation.type === 'direct') {
    if (isDirectPeerDeleted(conversation, meUserId)) return `${APP_TITLE} | ${uiI18n.t('sharedUi:deletedUser')}`;
    const other = directUser(conversation, meUserId, users);
    const label = other?.username ? `@${other.username}` : other?.displayName;
    return label ? `${APP_TITLE} | ${label}` : APP_TITLE;
  }
  const channel = conversation.type === 'text' ? `#${conversation.title}` : conversation.title;
  return serverName ? `${APP_TITLE} | ${channel} | ${serverName}` : `${APP_TITLE} | ${channel}`;
}

export function directUser(conversation: Conversation | null | undefined, meUserId: string | null, users: Map<string, PublicUser>): PublicUser | null {
  if (!conversation || conversation.type !== 'direct') return null;
  const otherId = conversation.memberIds.find((id) => id !== meUserId);
  return otherId ? users.get(otherId) ?? null : null;
}

export function conversationMatchesQuery(
  conversation: Conversation,
  query: string,
  meUserId: string | null,
  users: Map<string, PublicUser>,
): boolean {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return true;
  return conversationTitle(conversation, meUserId, users).toLowerCase().includes(normalized);
}

export function callParticipantIds(meParticipantId: string | null, participants: ReadonlyMap<string, Pick<Participant, 'id' | 'callConversationId'>>, conversationId: string | null): string[] {
  if (!conversationId) return [];
  const ids: string[] = [];
  if (meParticipantId) ids.push(meParticipantId);
  for (const participant of participants.values()) {
    if (participant.callConversationId === conversationId) ids.push(participant.id);
  }
  return [...new Set(ids)];
}
