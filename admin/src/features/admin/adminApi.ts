import { ApiError, apiFetch } from '@/shared/api/transport';
import { ERROR_CODES } from '@/shared/api/errorCodes';
import { reportAdminAccessLost, reportAdminSessionEnded } from './adminAccess';
import { invalidateAdminLists } from './adminListCache';
import type { BadgeId, HeldBadge } from '@/features/badges/badgeCatalog';
import type { WallResponse } from '@/features/profile-preview/wallTypes';

// The server enforces access; hiding admin routes in the UI is not authorization.

export interface Page<T> { items: T[]; nextCursor: string | null }

/** apiFetch plus two rules, so the area reacts as a whole instead of each page
 * showing its own error: a 403 `forbidden` means the server no longer sees this
 * account as an administrator (demoted, suspended, role out of date); a 401
 * means there is no session any more (expired, revoked — even by this very admin). */
async function adminFetch<T>(path: string, init?: RequestInit): Promise<T> {
  try {
    const result = await apiFetch<T>(path, init);
    // anything but a read may have changed what a remembered list shows
    if (init?.method && init.method !== 'GET') invalidateAdminLists();
    return result;
  } catch (err) {
    if (init?.signal?.aborted) throw err;
    if (err instanceof ApiError && err.status === 403 && err.code === ERROR_CODES.forbidden) reportAdminAccessLost();
    else if (err instanceof ApiError && err.status === 401) reportAdminSessionEnded();
    throw err;
  }
}

function qs(params: Record<string, string | boolean | null | undefined>): string {
  const q = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === true) q.set(key, '1');
    else if (typeof value === 'string' && value) q.set(key, value);
  }
  const text = q.toString();
  return text ? `?${text}` : '';
}

const post = <T = { ok: true }>(path: string, body: Record<string, unknown>) => adminFetch<T>(path, { method: 'POST', body: JSON.stringify(body) });

// ---- users -------------------------------------------------------------------

export interface AdminUserRow {
  id: string; username: string; displayName: string; avatar: string; avatarColor: string;
  /** the still first frame of an animated avatar; missing from older servers */
  avatarPoster?: string;
  role: 'user' | 'admin'; status: 'active' | 'suspended'; createdAt: string;
  lastSeenAt: string | null; online: boolean;
}
export interface AuditRow {
  id: string; at: string; actorId: string | null; actorLabel: string; action: string; targetType: string;
  targetId: string; targetLabel: string; reason: string; result: 'ok' | 'failed'; detail: Record<string, unknown>; requestId: string;
}
export interface AdminUserDetail {
  user: AdminUserRow & { email: string | null; statusReason: string; statusChangedAt: string | null };
  servers: { id: string; name: string; status: string; isOwner: boolean }[];
  /** missing from a server older than badges */
  badges?: (HeldBadge & { source: 'admin' | 'automatic' })[];
  /** missing from a server older than Turbo */
  turbo?: AdminTurbo;
  storage: { bytes: number; files: number };
  history: AuditRow[];
}

/** One period of Turbo the account was given, by hand or by a payment. */
export interface TurboGrant {
  id: string; source: 'admin' | 'payment';
  /** where it stands on the server's clock when the page read it */
  state: 'active' | 'scheduled' | 'ended' | 'revoked';
  startsAt: string; endsAt: string; revokedAt: string | null;
  grantedBy: string | null; grantedByUsername: string | null; reason: string; createdAt: string;
}
/** The account's Turbo: until when it lasts (null without it) and every grant, newest first. */
export interface AdminTurbo { until: string | null; grants: TurboGrant[] }
export type TurboDuration = '1d' | '7d' | '30d';

/** What a confirmed action asks after the password: a code sent to the admin's email, or (`method: 'authenticator'`)
 * one their authenticator app shows. A server older than authenticator apps sends no `method`. */
export type SecondFactorRequested = { codeRequired: true; method?: 'email'; email: string } | { codeRequired: true; method: 'authenticator' };

export const fetchAdminUsers = (filters: { q?: string; status?: string; role?: string; from?: string; to?: string }, cursor: string | null) =>
  adminFetch<Page<AdminUserRow>>(`/api/admin/users${qs({ ...filters, cursor })}`);
export const fetchAdminUser = (id: string) => adminFetch<AdminUserDetail>(`/api/admin/users/${encodeURIComponent(id)}`);
// `code`: the emailed confirmation, needed when the account is another administrator's
export const suspendUser = (id: string, reason: string, code?: string) => post(`/api/admin/users/${encodeURIComponent(id)}/suspend`, { reason, code });
export const requestAdminAccountCode = (id: string, action: 'suspend' | 'delete', reason: string, password: string) =>
  post<SecondFactorRequested>(`/api/admin/users/${encodeURIComponent(id)}/${action}/request`, { reason, password });
export const reactivateUser = (id: string, reason: string) => post(`/api/admin/users/${encodeURIComponent(id)}/reactivate`, { reason });
const adminRolePath = (id: string, action: 'grant' | 'revoke') => `/api/admin/users/${encodeURIComponent(id)}/${action}-admin`;
export const requestAdminRoleCode = (id: string, action: 'grant' | 'revoke', reason: string, password: string) =>
  post<SecondFactorRequested>(`${adminRolePath(id, action)}/request`, { reason, password });
export const changeAdminRole = (id: string, action: 'grant' | 'revoke', reason: string, code: string) =>
  post(adminRolePath(id, action), { reason, code });
export const revokeUserSessions = (id: string, reason: string) => post(`/api/admin/users/${encodeURIComponent(id)}/revoke-sessions`, { reason });
export const grantBadge = (id: string, badge: BadgeId, reason: string) => post(`/api/admin/users/${encodeURIComponent(id)}/badges/${badge}`, { reason });
export const revokeBadge = (id: string, badge: BadgeId, reason: string) =>
  adminFetch<{ ok: true }>(`/api/admin/users/${encodeURIComponent(id)}/badges/${badge}`, { method: 'DELETE', body: JSON.stringify({ reason }) });
/** Adds Turbo after what the account holds: a preset length, or until a moment (ISO) within 12 months. */
export const grantTurbo = (id: string, period: { duration: TurboDuration } | { until: string }, reason: string) =>
  post(`/api/admin/users/${encodeURIComponent(id)}/turbo`, { ...period, reason });
/** Ends the account's Turbo now, time not yet started included. */
export const revokeTurbo = (id: string, reason: string) =>
  adminFetch<{ ok: true }>(`/api/admin/users/${encodeURIComponent(id)}/turbo`, { method: 'DELETE', body: JSON.stringify({ reason }) });
export const deleteUser = (id: string, reason: string, confirm: string, code?: string) =>
  adminFetch<{ ok: true }>(`/api/admin/users/${encodeURIComponent(id)}`, { method: 'DELETE', body: JSON.stringify({ reason, confirm, code }) });

// ---- profile and connections -------------------------------------------------

export type ConnectionProvider = 'url' | 'myanimelist' | 'github' | 'steam' | 'twitch';

/** One of an account's connections as the panel manages it, the ones hidden from the profile included. */
export interface AdminConnection {
  id: string; provider: ConnectionProvider; value: string; url: string; position: number; showOnProfile: boolean;
  status: 'ready' | 'pending' | 'error';
  syncedAt: string | null;
  /** null for a plain link, which is never synced */
  nextSyncAt: string | null;
  /** the worker holds it right now */
  syncing: boolean;
  syncError: string | null; attempts: number;
  /** the stored copy of what the service answered, in bytes */
  snapshotBytes: number;
  /** the widgets that copy holds */
  widgets: string[];
  /** the widgets of this connection placed on the Wall */
  onWall: string[];
}

/** The profile as a visitor's modal draws it. Media addresses already point at the admin site's proxy. */
export interface AdminUserProfile {
  profile: {
    id: string; username: string; displayName: string; avatar: string; avatarPoster: string; avatarColor: string;
    banner: string; bio: string; profileLinks: string[]; memberSince: string;
    online: boolean; presence: string;
    customStatus: { emoji: string; text: string; expiresAt: string | null } | null;
  };
  badges: HeldBadge[];
  steamConnection?: { url: string; label: string };
  wall: WallResponse;
  connections: AdminConnection[];
}

export interface UsageCounts { requests: number; failures: number; rateLimited: number; bytes: number }
interface UsageRow extends UsageCounts { day: string; service: string; purpose: 'api' | 'media' }

export interface AdminProviderSummary {
  provider: ConnectionProvider;
  /** the server has what the service needs (an API key, IGDB's credentials for Twitch) */
  configured: boolean;
  total: number; accounts: number; shown: number; failing: number; pending: number;
  /** syncs that will run in the next 24 hours, at most one request batch each */
  dueNextDay: number;
  snapshotBytes: number;
  lastSyncedAt: string | null;
  /** the service asked us to wait (or GitHub's own spacing) until then */
  waitingUntil: string | null;
  errors: { code: string; count: number }[];
}

interface AdminFailingConnection {
  id: string; provider: ConnectionProvider; value: string; url: string; syncError: string | null; attempts: number;
  syncedAt: string | null; nextSyncAt: string;
  user: { id: string; username: string; displayName: string; avatar: string; avatarColor: string };
}

export interface AdminConnectionsOverview {
  timeZone: string;
  policy: { syncIntervalMs: number; providerRequestIntervalMs: number; githubSyncIntervalMs: number; maxConnections: number };
  services: Record<'steam' | 'twitch' | 'igdb' | 'myanimelist' | 'steamgriddb' | 'mediaProxy', boolean>;
  providers: AdminProviderSummary[];
  usage: {
    /** the last 30 calendar days in `timeZone`, oldest first */
    days: string[];
    services: string[];
    rows: UsageRow[];
    /** the last 24 hours, by service and purpose */
    lastDay: (UsageCounts & { service: string; purpose: 'api' | 'media' })[];
  };
  failing: AdminFailingConnection[];
}

export const fetchAdminUserProfile = (id: string) => adminFetch<AdminUserProfile>(`/api/admin/users/${encodeURIComponent(id)}/profile`);
const connectionPath = (userId: string, connectionId: string) => `/api/admin/users/${encodeURIComponent(userId)}/connections/${encodeURIComponent(connectionId)}`;
export const resyncUserConnection = (userId: string, connectionId: string, reason: string) => post(`${connectionPath(userId, connectionId)}/resync`, { reason });
export const removeUserConnection = (userId: string, connectionId: string, reason: string) =>
  adminFetch<{ ok: true }>(connectionPath(userId, connectionId), { method: 'DELETE', body: JSON.stringify({ reason }) });
export const fetchAdminConnections = (signal?: AbortSignal) => adminFetch<AdminConnectionsOverview>('/api/admin/connections', { signal });

// ---- servers -----------------------------------------------------------------

export interface AdminServerRow {
  id: string; name: string; icon: string; status: 'active' | 'suspended'; memberCount: number; channelCount: number;
  ownerId: string | null; ownerUsername: string | null; createdAt: string; lastMessageAt: number | null;
}
export interface AdminServerMember { user: { id: string; username: string; displayName: string; avatar: string; avatarColor: string }; roleIds: string[]; isOwner: boolean; at: string }
export interface AdminServerDetail {
  server: AdminServerRow & { statusReason: string };
  channels: { id: string; type: 'text' | 'voice'; name: string }[];
  members: Page<AdminServerMember>;
  history: AuditRow[];
}

export const fetchAdminServers = (filters: { q?: string; status?: string; orphan?: boolean }, cursor: string | null) =>
  adminFetch<Page<AdminServerRow>>(`/api/admin/servers${qs({ ...filters, cursor })}`);
export const fetchAdminServer = (id: string, cursor?: string | null) => adminFetch<AdminServerDetail>(`/api/admin/servers/${encodeURIComponent(id)}${qs({ cursor })}`);
export const suspendServer = (id: string, reason: string) => post(`/api/admin/servers/${encodeURIComponent(id)}/suspend`, { reason });
export const reactivateServer = (id: string, reason: string) => post(`/api/admin/servers/${encodeURIComponent(id)}/reactivate`, { reason });
export const assignServerOwner = (id: string, userId: string, reason: string) => post(`/api/admin/servers/${encodeURIComponent(id)}/owner`, { userId, reason });
/** `confirm`: the server's name as typed (its id when it has none); the server checks it. */
export const deleteServer = (id: string, reason: string, confirm: string) =>
  adminFetch<{ ok: true }>(`/api/admin/servers/${encodeURIComponent(id)}`, { method: 'DELETE', body: JSON.stringify({ reason, confirm }) });

// ---- webhooks ----------------------------------------------------------------

export interface AdminWebhookRow {
  id: string; name: string; avatar: string; channelId: string; channelName: string; serverId: string; serverName: string; serverStatus: string;
  createdAt: string; lastUsedAt: string | null; messageCount: number;
}
export interface AdminWebhookDetail {
  webhook: AdminWebhookRow & { tokenRotatedAt: string; messagesLast24h: number };
  history: AuditRow[];
}

export const fetchAdminWebhooks = (filters: { q?: string }, cursor: string | null) =>
  adminFetch<Page<AdminWebhookRow>>(`/api/admin/webhooks${qs({ ...filters, cursor })}`);
export const fetchAdminWebhook = (id: string) => adminFetch<AdminWebhookDetail>(`/api/admin/webhooks/${encodeURIComponent(id)}`);
export const revokeWebhook = (id: string, reason: string) => post(`/api/admin/webhooks/${encodeURIComponent(id)}/revoke`, { reason });

// ---- feedback ----------------------------------------------------------------

export type FeedbackStatus = 'open' | 'reviewing' | 'approved' | 'declined';
export interface AdminFeedbackRow {
  id: string; category: string; title: string; status: FeedbackStatus; author: string | null; authorId: string;
  answered: boolean; createdAt: string;
}
export interface AdminFeedbackDetail {
  feedback: AdminFeedbackRow & { body: string; response: string; responder: string | null; respondedAt: string | null };
  history: AuditRow[];
}

export const fetchAdminFeedbackList = (filters: { status?: string; category?: string }, cursor: string | null) =>
  adminFetch<Page<AdminFeedbackRow>>(`/api/admin/feedback${qs({ ...filters, cursor })}`);
export const fetchAdminFeedback = (id: string) => adminFetch<AdminFeedbackDetail>(`/api/admin/feedback/${encodeURIComponent(id)}`);
export const reviewFeedback = (id: string, input: { status: FeedbackStatus; response: string }) =>
  post(`/api/admin/feedback/${encodeURIComponent(id)}/review`, input);

// ---- support tickets -----------------------------------------------------------

export type SupportStatus = 'open' | 'in_progress' | 'waiting_user' | 'resolved';
export interface AdminSupportRow {
  id: string; category: string; subject: string; status: SupportStatus; author: string | null; authorId: string;
  messageCount: number;
  /** the last message is the team's: nothing waits for an answer */
  lastFromTeam: boolean;
  lastMessageAt: string; createdAt: string;
}
interface AdminSupportMessage { id: string; fromTeam: boolean; author: string | null; body: string; createdAt: string }
export interface AdminSupportDetail { ticket: AdminSupportRow; messages: AdminSupportMessage[]; history: AuditRow[] }

export const fetchAdminSupportList = (filters: { status?: string; category?: string }, cursor: string | null) =>
  adminFetch<Page<AdminSupportRow>>(`/api/admin/support${qs({ ...filters, cursor })}`);
export const fetchAdminSupportTicket = (id: string) => adminFetch<AdminSupportDetail>(`/api/admin/support/${encodeURIComponent(id)}`);
export const replyToSupportTicket = (id: string, input: { body: string; status: SupportStatus }) =>
  post(`/api/admin/support/${encodeURIComponent(id)}/reply`, input);
export const setSupportTicketStatus = (id: string, status: SupportStatus) =>
  post(`/api/admin/support/${encodeURIComponent(id)}/status`, { status });

// ---- official account ----------------------------------------------------------

export interface OfficialAccount {
  id: string; username: string; displayName: string; avatar: string; avatarColor: string; bio: string;
  /** 16:9; '' for none, and absent from a server older than banners */
  banner?: string;
}
export interface Announcement {
  id: string; text: string; author: string | null; audienceCount: number; deliveredCount: number; createdAt: string; finishedAt: string | null;
}
export interface OfficialOverview { account: OfficialAccount | null; announcements: Announcement[] }

export const fetchOfficial = () => adminFetch<OfficialOverview>('/api/admin/official');
export const createOfficialAccount = (input: { username: string; displayName: string }) =>
  post<{ account: OfficialAccount }>('/api/admin/official', input);
export const updateOfficialAccount = (input: { displayName?: string; bio?: string; avatar?: ''; banner?: '' }) =>
  adminFetch<{ account: OfficialAccount }>('/api/admin/official', { method: 'PATCH', body: JSON.stringify(input) });
export const uploadOfficialAvatar = (file: File) =>
  adminFetch<{ account: OfficialAccount }>('/api/admin/official/avatar', { method: 'POST', body: file, headers: { 'Content-Type': file.type } });
/** `crop` is the 16:9 frame chosen in the panel, in the picture's pixels (bannerCrop.ts). */
export const uploadOfficialBanner = (file: File, crop: string) =>
  adminFetch<{ account: OfficialAccount }>(`/api/admin/official/banner${qs({ crop })}`, { method: 'POST', body: file, headers: { 'Content-Type': file.type } });
export const sendAnnouncement = (text: string) => post<{ id: string }>('/api/admin/official/announcements', { text });

// ---- reports -----------------------------------------------------------------

export interface AdminReportRow {
  id: string; targetType: 'user' | 'server' | 'message'; targetId: string; targetLabel: string; category: string;
  status: 'open' | 'reviewing' | 'resolved' | 'dismissed'; reporter: string | null; assignee: string | null; createdAt: string;
}
export interface AdminReportDetail {
  report: AdminReportRow & { details: string; snapshot: Record<string, unknown>; resolution: string; resolutionNote: string; resolvedAt: string | null };
  history: AuditRow[];
}
export type ReportAction = 'suspend_user' | 'suspend_server' | 'delete_message';

export const fetchAdminReports = (filters: { status?: string; targetType?: string }, cursor: string | null) =>
  adminFetch<Page<AdminReportRow>>(`/api/admin/reports${qs({ ...filters, cursor })}`);
export const fetchAdminReport = (id: string) => adminFetch<AdminReportDetail>(`/api/admin/reports/${encodeURIComponent(id)}`);
export const claimReport = (id: string, reason: string) => post(`/api/admin/reports/${encodeURIComponent(id)}/claim`, { reason });
export const resolveReport = (id: string, input: { reason: string; action: ReportAction | null; dismiss: boolean }) =>
  post(`/api/admin/reports/${encodeURIComponent(id)}/resolve`, input);

// ---- audit -------------------------------------------------------------------

export const fetchAudit = (filters: { actor?: string; targetType?: string; targetId?: string; action?: string; from?: string; to?: string }, cursor: string | null) =>
  adminFetch<Page<AuditRow>>(`/api/admin/audit${qs({ ...filters, cursor })}`);

// ---- system ------------------------------------------------------------------

export interface SweepResult {
  at: string; dryRun: boolean; scanned: number; orphanCount: number; orphanBytes: number; deleted: number; failed: number; recent: number; missingFiles: number;
}
interface RetentionTargetResult { key: string; days: number; cutoff: string | null; deleted: number; batches: number; failed: boolean }
export interface RetentionInfo {
  targets: { key: string; days: number }[];
  last: { at: string; durationMs: number; targets: RetentionTargetResult[] } | null;
}
export interface SystemInfo {
  /** when this server process started, i.e. the last deploy or restart */
  startedAt: string;
  uptimeSeconds?: number;
  storage: { usedBytes: number; files: number; maxBytes: number };
  connections: { live: number; onlineAccounts: number; max: number; perAccountMax: number; perIpMax: number };
  accounts: { total: number; newLastHour: number; newPerHourCap: number; activeAdmins: number; suspended: number };
  livekit: { configured: boolean };
  outbox: { pending: number; failed: number };
  notifications: { unread: number };
  retention: RetentionInfo;
  orphanSweep: { dryRunByDefault: boolean; /** absent on a server that predates it */ graceMs?: number; last: SweepResult | null };
}

export const fetchSystem = (signal?: AbortSignal) => adminFetch<SystemInfo>('/api/admin/system', { signal });

export interface CallMetricDay { day: string; calls: number | null; screens: number | null }
export interface CallMetrics {
  current: {
    calls: number;
    accountsInCall: number;
    onlineAccounts: number;
    at: string;
    screens: { count: number; at: string; stale: boolean } | null;
  };
  timeZone: string;
  history: CallMetricDay[];
}

export const fetchCallMetrics = (signal?: AbortSignal) => adminFetch<CallMetrics>('/api/admin/call-metrics', { signal });

interface InsightDay { day: string; accounts: number; servers: number }
/** Growth and moderation figures for the charts; a server older than them answers 404. */
export interface AdminInsights {
  timeZone: string;
  /** the last 30 calendar days in `timeZone`, oldest first */
  days: InsightDay[];
  servers: { total: number; suspended: number };
  reports: Record<'open' | 'reviewing' | 'resolved' | 'dismissed', number>;
}

export const fetchInsights = (signal?: AbortSignal) => adminFetch<AdminInsights>('/api/admin/insights', { signal });

// ---- backup ------------------------------------------------------------------

export interface BackupInfo {
  /** false when the server cannot run pg_dump */
  available: boolean;
  running: { by: string; startedAt: string } | null;
  estimate: { databaseBytes: number; uploadsBytes: number; files: number };
  recent: AuditRow[];
}

export const fetchBackupInfo = () => adminFetch<BackupInfo>('/api/admin/backup');
/** A one-time link to the ZIP, valid for a minute and only for this admin. */
export const requestBackupCode = (reason: string, password: string) =>
  post<SecondFactorRequested>('/api/admin/backup/download/request', { reason, password });
export const requestBackupDownload = (reason: string, code: string) => post<{ url: string; expiresAt: string }>('/api/admin/backup/download', { reason, code });
export const sweepOrphans = (input: { dryRun: true } | { dryRun: false; reason: string }) =>
  adminFetch<{ result: SweepResult }>('/api/admin/system/sweep-orphans', { method: 'POST', body: JSON.stringify(input) });
