import { i18n as uiI18n } from '@/shared/i18n';
import type { NotificationEntry } from '@/shared/api/api';
import { ROUTES, friendsSection } from '@/shared/lib/routes';
import { currentLocale } from '@/shared/lib/locale';

export function describeNotification(entry: NotificationEntry): string {
  const who = entry.actor?.displayName ?? uiI18n.t('notifications:someone');
  switch (entry.kind) {
    case 'friend_request': return uiI18n.t('notifications:whoSentARequestForFriendship', { who });
    case 'friend_accepted': return uiI18n.t('notifications:whoAcceptedHisRequestForFriendship', { who });
    case 'server_invitation': return entry.server
      ? uiI18n.t('notifications:whoInvitedYouToTheServerName', { who, name: entry.server.name })
      : uiI18n.t('notifications:whoInvitedYouToAServer', { who });
    case 'mention': {
      const conversation = entry.mention?.conversation;
      if (!conversation || conversation.type === 'direct') return uiI18n.t('notifications:whoMentionedYouInAConversation', { who });
      const where = `#${conversation.name} · ${conversation.serverName}`;
      // a webhook has no account behind it: the channel is who mentioned you
      if (!entry.actor) return uiI18n.t('notifications:youWereMentionedInWhere', { where });
      return uiI18n.t('notifications:whoMentionedYouInWhere', { who, where });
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
  if (minutes < 1) return uiI18n.t('notifications:now');
  if (minutes < 60) return uiI18n.t('notifications:hourAgoMinutesMin', { minutes });
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return uiI18n.t('notifications:thereHoursH', { hours });
  const days = Math.floor(hours / 24);
  if (days < 7) return uiI18n.t('notifications:thereDaysD', { days });
  return new Date(then).toLocaleDateString(currentLocale(), { day: '2-digit', month: 'short' });
}
