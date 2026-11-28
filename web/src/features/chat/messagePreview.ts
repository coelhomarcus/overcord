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
    return `${message.name ?? ''} fixou uma mensagem`;
  }
  if (message.kind === 'server_invite') {
    return message.invitation ? `Convite para o servidor ${message.invitation.serverName}` : 'Convite indisponível';
  }
  if (message.kind === 'call_invite') {
    return message.callInvite ? `Convite para o canal de voz ${message.callInvite.channelName}` : 'Convite para chamada indisponível';
  }
  if (message.sticker !== undefined) return stickerLabel(message.sticker?.name);
  if (gifMessageUrl(message.text)) return 'GIF';
  if (!message.text && message.attachments?.[0]?.voice) return `🎤 Mensagem de voz`;
  // a bot may send only a card: its title says what it's about
  const card = message.richEmbeds?.[0];
  return roleMentionsAsText(customEmojisAsText(message.text), servers) || card?.title || card?.description || (card ? 'Aviso' : 'Anexo');
}

/** "Sticker: name", or just "Sticker" once it was deleted. */
export function stickerLabel(name: string | null | undefined): string {
  return name ? `Figurinha: ${name}` : 'Figurinha';
}
