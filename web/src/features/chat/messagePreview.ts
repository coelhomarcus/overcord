import { i18n as uiI18n } from '@/shared/i18n';
import type { ChatMessage, RoleSummary } from '@/shared/types/protocol';
import { gifMessageUrl } from '@/features/gifs/klipyMedia';
import { dmCallLine } from './dmCallLine';
import { customEmojisAsText } from '@/features/emoji/customEmojiText';
import { roleMentionsAsText } from './roleMentionText';

/** One-line text for a message wherever the body itself can't be shown
 * (sidebar subtitle, desktop notification). Invite cards have an empty
 * `text`, so without this they would read as an attachment. */
export function messagePreviewText(
  message: Pick<ChatMessage, 'text' | 'kind' | 'invitation' | 'callInvite' | 'richEmbeds'> & Partial<Pick<ChatMessage, 'id' | 'name' | 'callDurationSeconds' | 'attachments' | 'sticker'>>,
  viewerId?: string | null,
  /** the reader's servers, to name the roles it mentions */
  servers: readonly { roles: readonly RoleSummary[] }[] = [],
): string {
  if (message.kind === 'dm_call') {
    return dmCallLine({
      viewerId: viewerId ?? null,
      callerId: message.id ?? null,
      callerName: message.name ?? '',
      durationSeconds: message.callDurationSeconds ?? null,
    });
  }
  if (message.kind === 'pin_notice') {
    return uiI18n.t('chat:value1FixedAMessage', { value1: message.name ?? '' });
  }
  if (message.kind === 'server_invite') {
    return message.invitation ? uiI18n.t('chat:invitationToServerServername', { serverName: message.invitation.serverName }) : uiI18n.t('chat:invitationUnavailable');
  }
  if (message.kind === 'call_invite') {
    return message.callInvite ? uiI18n.t('chat:invitationToVoiceChannelChannelname', { channelName: message.callInvite.channelName }) : uiI18n.t('chat:invitationToCallUnavailable');
  }
  if (message.sticker !== undefined) return stickerLabel(message.sticker?.name);
  if (gifMessageUrl(message.text)) return 'GIF';
  if (!message.text && message.attachments?.[0]?.voice) return uiI18n.t('chat:voiceMessage');
  // a bot may send only a card: its title says what it's about
  const card = message.richEmbeds?.[0];
  return roleMentionsAsText(customEmojisAsText(message.text), servers) || card?.title || card?.description || (card ? 'Aviso' : uiI18n.t('chat:annex'));
}

/** "Sticker: name", or just "Sticker" once it was deleted. */
export function stickerLabel(name: string | null | undefined): string {
  return name ? uiI18n.t('chat:figName', { name }) : uiI18n.t('chat:figurine');
}
