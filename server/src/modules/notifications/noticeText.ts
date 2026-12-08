import type { Locale } from '../../lib/localization.js';

/** A desktop notice the open tabs show for a social event (liveNotices.ts). */
export interface Notice {
  title: string;
  body: string;
  path: string;
  tag: string;
  person?: { id: string; name: string; avatar?: string; avatarColor: string };
  server?: { id: string; name: string; icon?: string };
}

const UPLOADED_AVATAR_RE = /^\/uploads\/[0-9a-f]{32}$/;

/**
 * Only our own uploads qualify, so a notice never makes the browser fetch an arbitrary host. The still
 * frame is preferred because a notification icon must not be a GIF.
 */
export function uploadedAvatarPath(user: { avatar: string; avatarPoster: string } | null | undefined): string | undefined {
  if (!user) return undefined;
  for (const candidate of [user.avatarPoster, user.avatar]) if (UPLOADED_AVATAR_RE.test(candidate)) return candidate;
  return undefined;
}

/** A server's icon, under the same rule as an avatar. */
export function serverIconPath(icon: string): string | undefined {
  return UPLOADED_AVATAR_RE.test(icon) ? icon : undefined;
}

/** Who a notice is about, as the open tab draws them. */
export function noticePerson(user: { id: string; username: string; displayName: string; avatar: string; avatarPoster: string; avatarColor: string }): NonNullable<Notice['person']> {
  const avatar = uploadedAvatarPath(user);
  return { id: user.id, name: user.displayName || user.username, avatarColor: user.avatarColor, ...(avatar ? { avatar } : {}) };
}

/** `@username` under the display name, only when it adds something the title does not already say. */
export function handleLine(user: { username: string; displayName: string }): string {
  return user.displayName && user.displayName !== user.username ? `@${user.username}` : '';
}

export function friendRequestNoticeText(user: { username: string; displayName: string }, locale: Locale = 'en'): { title: string; body: string } {
  const name = user.displayName || user.username;
  return { title: locale === 'pt-BR' ? `${name} enviou um pedido de amizade` : `${name} sent you a friend request`, body: handleLine(user) };
}

export function friendAcceptedNoticeText(user: { username: string; displayName: string }, locale: Locale = 'en'): { title: string; body: string } {
  const name = user.displayName || user.username;
  return { title: locale === 'pt-BR' ? `${name} aceitou seu pedido de amizade` : `${name} accepted your friend request`, body: '' };
}

export function serverInvitationNoticeText(input: { inviterName: string; serverName: string }, locale: Locale = 'en'): { title: string; body: string } {
  return {
    title: locale === 'pt-BR' ? `Convite para ${input.serverName}` : `Invitation to ${input.serverName}`,
    body: locale === 'pt-BR' ? `${input.inviterName} convidou você` : `${input.inviterName} invited you`,
  };
}
