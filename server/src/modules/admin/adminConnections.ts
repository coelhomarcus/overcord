import { and, asc, desc, eq, gte, isNotNull, sql } from 'drizzle-orm';
import { config } from '../../config/env.js';
import { db } from '../../db/client.js';
import { connectionSyncLimits, externalApiUsage, profileConnections, profileWallWidgets, users } from '../../db/schema.js';
import { EXTERNAL_SERVICES } from '../../integrations/externalUsage.js';
import { listUserBadges } from '../badges/badgesRepository.js';
import { readPublicSteamConnection, readWall, removeConnectionAsAdmin, resyncConnectionAsAdmin, type AdminConnectionChange } from '../connections/connections.js';
import { configuredProviders, GITHUB_SYNC_INTERVAL_MS, MAX_CONNECTIONS, PROVIDER_REQUEST_INTERVAL_MS, SYNC_INTERVAL_MS } from '../connections/policy.js';
import type { ConnectionProvider } from '../connections/types.js';
import { forAdminSite } from '../media-proxy/mediaProxyUrls.js';
import { listOnlineUserIds } from '../presence/participants.js';
import { resolveDisplayName } from '../users/users.js';
import { ADMIN_METRICS_TIME_ZONE, adminMetricsDays } from './adminCallMetrics.js';
import { dayStart, localDay } from './adminInsights.js';
import { lockActingAdmin } from './adminActor.js';
import { recordAudit, type AuditActor } from './auditLog.js';

const PROVIDERS: ConnectionProvider[] = ['steam', 'twitch', 'github', 'myanimelist', 'url'];
const USAGE_DAYS = 30;
const FAILING_LIMIT = 25;
const DAY_MS = 86_400_000;

const t = profileConnections;
// the stored snapshot's size, what the account costs in the database beyond the row itself
const snapshotBytes = sql<number>`coalesce(octet_length(${t.snapshot}::text), 0)::int`;

const connectionStatus = (row: { provider: string; syncError: string | null; syncedAt: Date | null }) =>
  row.provider === 'url' ? 'ready' : row.syncError ? 'error' : row.syncedAt ? 'ready' : 'pending';

/** Everything the panel shows of one account's connection, hidden ones included. */
async function listAdminConnections(userId: string) {
  const [rows, wall] = await Promise.all([
    db.select({
      id: t.id, provider: t.provider, value: t.value, url: t.url, position: t.position, showOnProfile: t.showOnProfile,
      syncedAt: t.syncedAt, nextSyncAt: t.nextSyncAt, syncError: t.syncError, attempts: t.attempts, leaseUntil: t.leaseUntil,
      widgets: sql<string[]>`coalesce((select array_agg(k order by k) from jsonb_object_keys(${t.snapshot} -> 'widgets') as k), '{}')`,
      snapshotBytes,
    }).from(t).where(eq(t.userId, userId)).orderBy(asc(t.position), asc(t.id)),
    db.select({ connectionId: profileWallWidgets.connectionId, type: profileWallWidgets.type })
      .from(profileWallWidgets).where(and(eq(profileWallWidgets.userId, userId), isNotNull(profileWallWidgets.connectionId))),
  ]);
  const now = Date.now();
  return rows.map((row) => ({
    id: row.id, provider: row.provider, value: row.value, url: row.url, position: row.position, showOnProfile: row.showOnProfile,
    status: connectionStatus(row),
    syncedAt: row.syncedAt?.toISOString() ?? null,
    // a plain link is never synced
    nextSyncAt: row.provider === 'url' ? null : row.nextSyncAt.toISOString(),
    syncing: !!row.leaseUntil && row.leaseUntil.getTime() > now,
    syncError: row.syncError, attempts: row.attempts,
    snapshotBytes: row.snapshotBytes,
    widgets: row.widgets,
    onWall: wall.filter((widget) => widget.connectionId === row.id).map((widget) => widget.type),
  }));
}

/** The profile exactly as a visitor's modal draws it (card, badges, connections, Wall), plus the
 * account's connections as the panel manages them. Media addresses point at the admin site's proxy. */
export async function getAdminUserProfile(userId: string) {
  const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!user) return null;
  const links = Array.isArray(user.profileLinks) ? user.profileLinks : [];
  const [badges, steamConnection, wall, connections] = await Promise.all([
    listUserBadges(userId),
    readPublicSteamConnection(userId, links),
    readWall(userId, false, true),
    listAdminConnections(userId),
  ]);
  const customStatusLive = !user.customStatusExpiresAt || user.customStatusExpiresAt.getTime() > Date.now();
  const customStatus = customStatusLive && (user.customStatusEmoji || user.customStatusText)
    ? { emoji: user.customStatusEmoji, text: user.customStatusText, expiresAt: user.customStatusExpiresAt?.toISOString() ?? null }
    : null;
  return forAdminSite({
    profile: {
      id: user.id, username: user.username, displayName: resolveDisplayName(user.displayName, user.username),
      avatar: user.avatar, avatarPoster: user.avatarPoster, avatarColor: user.avatarColor, banner: user.banner, bio: user.bio,
      profileLinks: links, memberSince: user.createdAt.toISOString(),
      online: listOnlineUserIds().includes(user.id), presence: user.presenceStatus, customStatus,
    },
    badges: badges.map(({ id, grantedAt }) => ({ id, grantedAt })),
    ...(steamConnection && { steamConnection }),
    wall,
    connections,
  });
}

const usageTotals = {
  requests: sql<number>`coalesce(sum(${externalApiUsage.requests}), 0)::int`,
  failures: sql<number>`coalesce(sum(${externalApiUsage.failures}), 0)::int`,
  rateLimited: sql<number>`coalesce(sum(${externalApiUsage.rateLimited}), 0)::int`,
  bytes: sql<number>`coalesce(sum(${externalApiUsage.bytes}), 0)::float8`,
};

/** The instance's connections by service and what syncing them asks of each API: the connections,
 * their state, the stored snapshots, the syncs due in the next day and the calls of the last 30 days. */
export async function getAdminConnectionsOverview(now = new Date()) {
  const days = adminMetricsDays(now, USAGE_DAYS);
  const usageDay = localDay(externalApiUsage.hour);
  const dayAhead = new Date(now.getTime() + DAY_MS);
  const dayAgo = new Date(now.getTime() - DAY_MS);
  const [byProvider, errorRows, limits, usageRows, lastDay, failing] = await Promise.all([
    db.select({
      provider: t.provider,
      total: sql<number>`count(*)::int`,
      accounts: sql<number>`count(distinct ${t.userId})::int`,
      shown: sql<number>`count(*) filter (where ${t.showOnProfile})::int`,
      failing: sql<number>`count(*) filter (where ${t.syncError} is not null)::int`,
      pending: sql<number>`count(*) filter (where ${t.syncError} is null and ${t.syncedAt} is null)::int`,
      dueNextDay: sql<number>`count(*) filter (where ${t.nextSyncAt} <= ${dayAhead.toISOString()}::timestamptz)::int`,
      snapshotBytes: sql<number>`coalesce(sum(octet_length(${t.snapshot}::text)), 0)::float8`,
      lastSyncedAt: sql<string | null>`max(${t.syncedAt})`,
    }).from(t).groupBy(t.provider),
    db.select({ provider: t.provider, code: t.syncError, count: sql<number>`count(*)::int` })
      .from(t).where(isNotNull(t.syncError)).groupBy(t.provider, t.syncError),
    db.select().from(connectionSyncLimits),
    db.select({ day: usageDay, service: externalApiUsage.service, purpose: externalApiUsage.purpose, ...usageTotals })
      .from(externalApiUsage).where(gte(externalApiUsage.hour, dayStart(days[0]!)))
      .groupBy(usageDay, externalApiUsage.service, externalApiUsage.purpose),
    db.select({ service: externalApiUsage.service, purpose: externalApiUsage.purpose, ...usageTotals })
      .from(externalApiUsage).where(gte(externalApiUsage.hour, dayAgo))
      .groupBy(externalApiUsage.service, externalApiUsage.purpose),
    db.select({
      id: t.id, provider: t.provider, value: t.value, url: t.url, syncError: t.syncError, attempts: t.attempts,
      syncedAt: t.syncedAt, nextSyncAt: t.nextSyncAt,
      user: { id: users.id, username: users.username, displayName: users.displayName, avatar: users.avatar, avatarColor: users.avatarColor },
    }).from(t).innerJoin(users, eq(users.id, t.userId)).where(isNotNull(t.syncError))
      .orderBy(desc(t.attempts), asc(t.nextSyncAt)).limit(FAILING_LIMIT),
  ]);
  const configured = new Set<string>(configuredProviders(true));
  const limitOf = new Map(limits.map((row) => [row.provider, row.nextRequestAt]));
  const providers = PROVIDERS.map((provider) => {
    const row = byProvider.find((item) => item.provider === provider);
    const nextRequestAt = limitOf.get(provider);
    return {
      provider,
      configured: configured.has(provider),
      total: row?.total ?? 0, accounts: row?.accounts ?? 0, shown: row?.shown ?? 0,
      failing: row?.failing ?? 0, pending: row?.pending ?? 0,
      // a plain link is never synced, so nothing is ever due
      dueNextDay: provider === 'url' ? 0 : row?.dueNextDay ?? 0,
      snapshotBytes: row?.snapshotBytes ?? 0,
      lastSyncedAt: row?.lastSyncedAt ? new Date(row.lastSyncedAt).toISOString() : null,
      // a slot held past now: the service told us to wait (or GitHub's own spacing)
      waitingUntil: nextRequestAt && nextRequestAt > now ? nextRequestAt.toISOString() : null,
      errors: errorRows.filter((item) => item.provider === provider)
        .map((item) => ({ code: item.code ?? '', count: item.count })).sort((a, b) => b.count - a.count),
    };
  });
  return {
    timeZone: ADMIN_METRICS_TIME_ZONE,
    policy: {
      syncIntervalMs: SYNC_INTERVAL_MS, providerRequestIntervalMs: PROVIDER_REQUEST_INTERVAL_MS,
      githubSyncIntervalMs: GITHUB_SYNC_INTERVAL_MS, maxConnections: MAX_CONNECTIONS,
    },
    services: {
      steam: !!config.STEAM_WEB_API_KEY, twitch: !!(config.IGDB_CLIENT_ID && config.IGDB_CLIENT_SECRET),
      igdb: !!(config.IGDB_CLIENT_ID && config.IGDB_CLIENT_SECRET), myanimelist: !!config.MAL_CLIENT_ID,
      steamgriddb: !!config.STEAMGRIDDB_API_KEY, mediaProxy: config.MEDIA_PROXY_ENABLED,
    },
    providers,
    usage: {
      days,
      services: EXTERNAL_SERVICES,
      rows: usageRows.filter((row) => days.includes(row.day)),
      lastDay,
    },
    failing: failing.map((row) => ({
      id: row.id, provider: row.provider, value: row.value, url: row.url, syncError: row.syncError, attempts: row.attempts,
      syncedAt: row.syncedAt?.toISOString() ?? null, nextSyncAt: row.nextSyncAt.toISOString(),
      user: { ...row.user, displayName: resolveDisplayName(row.user.displayName, row.user.username) },
    })),
  };
}

interface Ctx { actor: AuditActor; reason: string; requestId: string }
export type ConnectionActionResult = { code: 'ok' | 'not_found' | 'forbidden' | 'invalid_action' };

// named as constants so the audit catalog test finds them (tests/modules/admin/auditActionCatalog.test.ts)
const REMOVE_CONNECTION_AUDIT_ACTION = 'user.remove_connection';
const RESYNC_CONNECTION_AUDIT_ACTION = 'user.resync_connection';

/** The same transaction steps for both actions: the acting admin is still one, and the trail entry. */
function adminChange(ctx: Ctx, userId: string, action: typeof REMOVE_CONNECTION_AUDIT_ACTION | typeof RESYNC_CONNECTION_AUDIT_ACTION): AdminConnectionChange {
  return {
    authorize: (tx) => lockActingAdmin(tx, ctx.actor.id),
    async record(tx, row) {
      const [target] = await tx.select({ username: users.username }).from(users).where(eq(users.id, userId)).limit(1);
      await recordAudit({
        actor: ctx.actor, action, targetType: 'user', targetId: userId, targetLabel: target?.username ?? userId, reason: ctx.reason,
        detail: { connectionId: row.id, provider: row.provider, value: row.value, url: row.url }, requestId: ctx.requestId,
      }, tx);
    },
  };
}

/** Removes a connection from an account, in the audit trail as `user.remove_connection`. */
export async function removeUserConnection(ctx: Ctx, userId: string, connectionId: string): Promise<ConnectionActionResult> {
  return { code: await removeConnectionAsAdmin(userId, connectionId, adminChange(ctx, userId, REMOVE_CONNECTION_AUDIT_ACTION)) };
}

/** Asks the worker to sync a connection now, in the audit trail as `user.resync_connection`. */
export async function resyncUserConnection(ctx: Ctx, userId: string, connectionId: string): Promise<ConnectionActionResult> {
  return { code: await resyncConnectionAsAdmin(userId, connectionId, adminChange(ctx, userId, RESYNC_CONNECTION_AUDIT_ACTION)) };
}
