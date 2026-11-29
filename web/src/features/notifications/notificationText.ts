import type { NotificationEntry } from '@/shared/api/api';
import { ROUTES, friendsSection } from '@/shared/lib/routes';
import { LOCALE } from '@/shared/lib/locale';

export function describeNotification(entry: NotificationEntry): string {
  const who = entry.actor?.displayName ?? 'Alguém';
  switch (entry.kind) {
    case 'friend_request': return `${who} enviou uma solicitação de amizade`;
    case 'friend_accepted': return `${who} aceitou sua solicitação de amizade`;
    case 'server_invitation': return entry.server
      ? `${who} convidou você para o servidor ${entry.server.name}`
      : `${who} convidou você para um servidor`;
    case 'mention': {
      const conversation = entry.mention?.conversation;
      if (!conversation || conversation.type === 'direct') return `${who} mencionou você em uma conversa`;
      const where = `#${conversation.name} · ${conversation.serverName}`;
      // a webhook has no account behind it: the channel is who mentioned you
      if (!entry.actor) return `Você foi mencionado em ${where}`;
      return `${who} mencionou você em ${where}`;
    }
  }
}

export function notificationTarget(entry: NotificationEntry): string {
  switch (entry.kind) {
    case 'friend_request': return friendsSection('received');
    case 'friend_accepted': return ROUTES.friends;
    case 'server_invitation': return friendsSection('invitations');
    // opened by jumping to the message itself (see NotificationBell), not by a route
    case 'mention': return ROUTES.home;
  }
}

export function formatRelativeTime(iso: string, now = Date.now()): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '';
  const minutes = Math.floor((now - then) / 60_000);
  if (minutes < 1) return 'agora';
  if (minutes < 60) return `há ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `há ${hours} h`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `há ${days} d`;
  return new Date(then).toLocaleDateString(LOCALE, { day: '2-digit', month: 'short' });
}
