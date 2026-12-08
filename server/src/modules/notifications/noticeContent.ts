import { and, eq, isNull } from 'drizzle-orm';
import { preferredLocale, type Locale } from '../../lib/localization.js';
import { db } from '../../db/client.js';
import { friendships, notifications, serverInvitations, servers, userPreferences, users, type OutboxEvent } from '../../db/schema.js';
import { recipientAcceptsNotices } from './notificationsPolicy.js';
import { liveNoticeKind, type LiveNoticeKind } from './liveNotices.js';
import { friendAcceptedNoticeText, friendRequestNoticeText, noticePerson, serverIconPath, serverInvitationNoticeText, type Notice } from './noticeText.js';

async function userCard(userId: string) {
  const [user] = await db.select({
    id: users.id, username: users.username, displayName: users.displayName, avatar: users.avatar, avatarPoster: users.avatarPoster, avatarColor: users.avatarColor,
  })
    .from(users).where(eq(users.id, userId)).limit(1);
  return user ?? null;
}

async function noticeFor(event: OutboxEvent, kind: LiveNoticeKind, locale: Locale): Promise<Notice | null> {
  const payload = event.payload as Record<string, unknown>;
  const reference = kind === 'server_invitation' ? payload.invitationId : payload.friendshipId;
  if (typeof reference !== 'string') return null;
  // the notification is gone or read: the request was answered in the meantime
  const [row] = await db.select({ id: notifications.id }).from(notifications).where(and(
    eq(notifications.recipientId, event.audienceUserId), eq(notifications.kind, kind), isNull(notifications.readAt),
    kind === 'server_invitation' ? eq(notifications.serverInvitationId, reference) : eq(notifications.friendshipId, reference),
  )).limit(1);
  if (!row) return null;
  if (kind === 'server_invitation') {
    const [invitation] = await db.select({
      status: serverInvitations.status, serverId: servers.id, serverName: servers.name, serverIcon: servers.icon, inviterId: serverInvitations.inviterId,
    })
      .from(serverInvitations).innerJoin(servers, eq(servers.id, serverInvitations.serverId))
      .where(eq(serverInvitations.id, reference)).limit(1);
    if (!invitation || invitation.status !== 'pending') return null;
    const inviter = await userCard(invitation.inviterId);
    if (!inviter) return null;
    const text = serverInvitationNoticeText({ inviterName: inviter.displayName || inviter.username, serverName: invitation.serverName }, locale);
    const icon = serverIconPath(invitation.serverIcon);
    return {
      ...text, path: '/friends?tab=pending#invitations', tag: `social-${row.id}`,
      person: noticePerson(inviter), server: { id: invitation.serverId, name: invitation.serverName, ...(icon ? { icon } : {}) },
    };
  }
  const [friendship] = await db.select({ status: friendships.status, low: friendships.userLowId, high: friendships.userHighId })
    .from(friendships).where(eq(friendships.id, reference)).limit(1);
  if (!friendship || friendship.status !== (kind === 'friend_request' ? 'pending' : 'accepted')) return null;
  // whoever the reader is not: the sender of a request, or the person who accepted theirs
  const person = await userCard(friendship.low === event.audienceUserId ? friendship.high : friendship.low);
  if (!person) return null;
  const text = kind === 'friend_request' ? friendRequestNoticeText(person, locale) : friendAcceptedNoticeText(person, locale);
  return { ...text, path: kind === 'friend_request' ? '/friends?tab=pending#received' : '/friends', tag: `social-${row.id}`, person: noticePerson(person) };
}

/** What a social outbox event shows its recipient's open tabs, or null when it shows nothing
 * (not a kind with a notice, the account is inactive or in "do not disturb", the request was
 * already answered...). */
export async function prepareNotice(event: OutboxEvent): Promise<Notice | null> {
  const kind = liveNoticeKind(event.type);
  if (!kind) return null;
  const [recipient] = await db.select({ status: users.status, presenceStatus: users.presenceStatus, preferences: userPreferences.data })
    .from(users).leftJoin(userPreferences, eq(userPreferences.userId, users.id)).where(eq(users.id, event.audienceUserId)).limit(1);
  if (!recipient || !recipientAcceptsNotices(recipient)) return null;
  return noticeFor(event, kind, preferredLocale(recipient.preferences?.notificationLanguage));
}
