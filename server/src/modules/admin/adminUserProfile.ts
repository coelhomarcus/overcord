import { eq } from 'drizzle-orm';
import { db } from '../../db/client.js';
import { users } from '../../db/schema.js';
import { listOnlineUserIds } from '../presence/participants.js';
import { profileBadges } from '../turbo/turboBadge.js';
import { resolveDisplayName } from '../users/users.js';

export async function getAdminUserProfile(userId: string) {
  const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!user) return null;
  const badges = await profileBadges(userId);
  const customStatusLive = !user.customStatusExpiresAt || user.customStatusExpiresAt.getTime() > Date.now();
  const customStatus = customStatusLive && (user.customStatusEmoji || user.customStatusText)
    ? { emoji: user.customStatusEmoji, text: user.customStatusText, expiresAt: user.customStatusExpiresAt?.toISOString() ?? null }
    : null;
  return {
    profile: {
      id: user.id, username: user.username, displayName: resolveDisplayName(user.displayName, user.username),
      avatar: user.avatar, avatarPoster: user.avatarPoster, avatarColor: user.avatarColor, banner: user.banner, bio: user.bio,
      memberSince: user.createdAt.toISOString(),
      online: listOnlineUserIds().includes(user.id), presence: user.presenceStatus, customStatus,
    },
    badges,
  };
}
