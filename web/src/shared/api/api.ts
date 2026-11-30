
import type { HeldBadge } from '@/features/badges/badgeCatalog';
import type { InvitationCard, ProfileStyle, PublicUser } from '@/shared/types/protocol';
import { apiFetch, type LoginChallenge } from '@/shared/api/transport';

export { ApiError, apiFetch, type LoginChallenge } from '@/shared/api/transport';


export interface ApiUser {
  id: string;
  username: string;
  email: string | null;
  displayName: string;
  avatar: string;
  avatarColor: string;
  banner: string;
  bio: string;
  profileLinks: string[];
  role: 'user' | 'admin';
}

/** `preferences`: the settings that follow the account, null until a device seeds them (absent from an older server). */
export function fetchMe(): Promise<{ user: ApiUser; preferences?: Record<string, unknown> | null }> {
  return apiFetch('/api/auth/me');
}

/** A login with two-step verification on answers with a challenge instead of the account: the session
 * only exists once the emailed code comes back with it (`verifyLoginCode`). */
export interface SignedIn { user: ApiUser; deletionCancelled?: true }

export function login(username: string, password: string): Promise<SignedIn | { twoFactor: LoginChallenge }> {
  return apiFetch('/api/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) });
}

export function verifyLoginCode(challenge: string, code: string): Promise<SignedIn> {
  return apiFetch('/api/auth/login/verify', { method: 'POST', body: JSON.stringify({ challenge, code }) });
}

export function resendLoginCode(challenge: string): Promise<{ ok: true }> {
  return apiFetch('/api/auth/login/resend', { method: 'POST', body: JSON.stringify({ challenge }) });
}

export interface SecurityStatus {
  twoFactorEnabled: boolean;
  /** email when a browser the account has not used lately signs in */
  loginAlertEnabled: boolean;
  /** false when the server has no email delivery: two-step login cannot be turned on */
  emailDeliveryAvailable: boolean;
  hasEmail: boolean;
  /** days without use after which a session ends; 0 = never */
  sessionIdleDays: number;
  /** missing from a server older than authenticator apps; `available` is false without TOTP_ENCRYPTION_KEY */
  authenticator?: { available: boolean; enabled: boolean; recoveryCodesLeft: number };
}

export function fetchSecurityStatus(): Promise<SecurityStatus> {
  return apiFetch('/api/auth/security');
}

/** A code sent to the account's current email, which the matching confirm call takes. */
export interface CurrentEmailCodeSent { codeRequired: true; method?: 'email'; email: string }

/** What a sensitive change asks after the password, with two-step login on: a code sent to the account's current
 * email, or (`method: 'authenticator'`) one its authenticator app shows. A server older than authenticator apps
 * sends no `method`. */
export type SecondFactorRequested = CurrentEmailCodeSent | { codeRequired: true; method: 'authenticator' };

/** The masked address the code went to, or null when the authenticator app shows it. */
export function codeSentTo(asked: SecondFactorRequested): string | null {
  return asked.method === 'authenticator' ? null : asked.email;
}

/** Turning them on asks nothing; turning them off asks the password and, with two-step login on, a code
 * (`confirmLoginAlertDisable`). */
export function setLoginAlerts(enabled: boolean, password?: string): Promise<{ loginAlertEnabled: boolean } | SecondFactorRequested> {
  return apiFetch('/api/auth/login-alerts', { method: 'PUT', body: JSON.stringify({ enabled, password }) });
}

export function confirmLoginAlertDisable(code: string): Promise<{ loginAlertEnabled: boolean }> {
  return apiFetch('/api/auth/login-alerts/disable/confirm', { method: 'POST', body: JSON.stringify({ code }) });
}

export function requestTwoFactorEnable(password: string): Promise<{ ok: true }> {
  return apiFetch('/api/auth/two-factor/enable/request', { method: 'POST', body: JSON.stringify({ password }) });
}

export function confirmTwoFactorEnable(code: string): Promise<{ twoFactorEnabled: boolean }> {
  return apiFetch('/api/auth/two-factor/enable/confirm', { method: 'POST', body: JSON.stringify({ code }) });
}

/** The password earns a code to the account email (`confirmTwoFactorDisable`); already off, it answers so. */
export function disableTwoFactor(password: string): Promise<{ twoFactorEnabled: boolean } | SecondFactorRequested> {
  return apiFetch('/api/auth/two-factor/disable', { method: 'POST', body: JSON.stringify({ password }) });
}

export function confirmTwoFactorDisable(code: string): Promise<{ twoFactorEnabled: boolean }> {
  return apiFetch('/api/auth/two-factor/disable/confirm', { method: 'POST', body: JSON.stringify({ code }) });
}

/** A new key for the authenticator app (`uri` goes in the QR code), or first a code to the account email when
 * two-step login by email is on (`verifyAuthenticatorSetupEmail`). */
export interface AuthenticatorSetup { secret: string; uri: string }
export function startAuthenticatorSetup(password: string): Promise<AuthenticatorSetup | CurrentEmailCodeSent> {
  return apiFetch('/api/auth/authenticator/setup', { method: 'POST', body: JSON.stringify({ password }) });
}

export function verifyAuthenticatorSetupEmail(code: string): Promise<AuthenticatorSetup> {
  return apiFetch('/api/auth/authenticator/setup/verify', { method: 'POST', body: JSON.stringify({ code }) });
}

/** A code from the app turns it on; the recovery codes are only ever shown in this answer. */
export function confirmAuthenticatorSetup(code: string): Promise<{ recoveryCodes: string[] }> {
  return apiFetch('/api/auth/authenticator/confirm', { method: 'POST', body: JSON.stringify({ code }) });
}

/** The password earns a challenge the app (or a recovery code) answers. */
export function requestAuthenticatorDisable(password: string): Promise<{ codeRequired: true; method: 'authenticator' }> {
  return apiFetch('/api/auth/authenticator/disable', { method: 'POST', body: JSON.stringify({ password }) });
}

export function confirmAuthenticatorDisable(code: string): Promise<{ authenticatorEnabled: false }> {
  return apiFetch('/api/auth/authenticator/disable/confirm', { method: 'POST', body: JSON.stringify({ code }) });
}

export function requestRecoveryCodes(password: string): Promise<{ codeRequired: true; method: 'authenticator' }> {
  return apiFetch('/api/auth/authenticator/recovery-codes', { method: 'POST', body: JSON.stringify({ password }) });
}

/** A new set of recovery codes; the earlier ones stop working. */
export function confirmRecoveryCodes(code: string): Promise<{ recoveryCodes: string[] }> {
  return apiFetch('/api/auth/authenticator/recovery-codes/confirm', { method: 'POST', body: JSON.stringify({ code }) });
}

/** Keeps this session and ends every other one. */
export function changePassword(currentPassword: string, newPassword: string): Promise<{ endedSessions: number }> {
  return apiFetch('/api/auth/password', { method: 'POST', body: JSON.stringify({ currentPassword, newPassword }) });
}

export interface AccountSession {
  id: string;
  current: boolean;
  ip: string;
  userAgent: string;
  createdAt: string;
  lastSeenAt: string;
}

export function fetchSessions(): Promise<{ sessions: AccountSession[] }> {
  return apiFetch('/api/auth/sessions');
}

export function endSession(id: string): Promise<void> {
  return apiFetch(`/api/auth/sessions/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export function endOtherSessions(): Promise<{ endedSessions: number }> {
  return apiFetch('/api/auth/sessions/end-others', { method: 'POST' });
}

export interface RegisterInput {
  username: string;
  email: string;
  password: string;
  /** the invite code */
  code: string;
}

/** A sign-up waiting for its email to be confirmed (with EMAIL_CONFIRMATION_REQUIRED on the server): no account
 * yet. `email` is in full right after the sign-up and masked when restored later. `expired`: the code and the
 * link no longer work, and a resend renews them. */
export interface PendingSignup {
  email: string;
  username: string;
  expired: boolean;
  /** absent when restored: only a send reports how it went */
  emailSent?: boolean;
  sendFailure?: 'rate_limited' | 'failed';
  resendAfterSec?: number;
}

/** A new account (`user`), or with confirmation required, the sign-up that waits for its email. */
/** No display name: the account shows its username until its owner picks one in the profile. */
export function register({ username, email, password, code }: RegisterInput): Promise<{ user: ApiUser } | { confirmation: PendingSignup }> {
  // the form asks for the password once; the server still checks a confirmation, so it gets the same value
  return apiFetch('/api/auth/register', { method: 'POST', body: JSON.stringify({ username, email, password, confirmPassword: password, code }) });
}

/** This browser's sign-up: `user` once its email was confirmed anywhere (this browser is then signed in), the
 * attempt while it waits, or `confirmation: null` when there is none. */
export function fetchSignupStatus(): Promise<{ user: ApiUser } | { confirmation: PendingSignup | null }> {
  return apiFetch('/api/auth/register/status', { method: 'POST', body: '{}' });
}

/** Sends the confirmation email again: for this browser's sign-up, or the one a link (`token`) names. */
export function resendSignupEmail(token?: string): Promise<{ confirmation: PendingSignup } | { confirmed: true; username: string }> {
  return apiFetch('/api/auth/register/resend', { method: 'POST', body: JSON.stringify(token ? { token } : {}) });
}

/** Confirms a sign-up with the emailed code (this browser's) or the link's token (any browser). The browser that
 * signed up gets the account (`user`); another one only learns it is confirmed. */
export function confirmSignup(proof: { code: string } | { token: string }): Promise<{ user: ApiUser } | { confirmed: true; username: string; alreadyConfirmed: boolean }> {
  return apiFetch('/api/auth/register/confirm', { method: 'POST', body: JSON.stringify(proof) });
}

export type RecoveryIdentifier = { type: 'email'; value: string } | { type: 'username'; value: string };

function identifierPayload(identifier: RecoveryIdentifier): { email: string } | { username: string } {
  return identifier.type === 'email' ? { email: identifier.value } : { username: identifier.value };
}

export function requestPasswordRecovery(identifier: RecoveryIdentifier): Promise<{ ok: true }> {
  return apiFetch('/api/auth/recovery/request', { method: 'POST', body: JSON.stringify(identifierPayload(identifier)) });
}

export function resetPassword(identifier: RecoveryIdentifier, code: string, password: string): Promise<{ ok: true }> {
  return apiFetch('/api/auth/recovery/reset', { method: 'POST', body: JSON.stringify({ ...identifierPayload(identifier), code, password }) });
}

/** The old address's link after an email change: restores it, sets `password` and ends every session. */
export function undoEmailChange(token: string, password: string): Promise<{ username: string }> {
  return apiFetch('/api/auth/email/undo', { method: 'POST', body: JSON.stringify({ token, password }) });
}

export interface UsernameAvailability {
  username: string;
  /** free for this account: nobody else has it in any letter case (the account's own name is free) */
  available: boolean;
  /** exactly the account's current name, so there is nothing to change */
  current: boolean;
}

export function checkUsernameAvailability(username: string, signal?: AbortSignal): Promise<UsernameAvailability> {
  return apiFetch(`/api/auth/username/availability?username=${encodeURIComponent(username)}`, { signal });
}

export function changeUsername(username: string, password: string): Promise<{ user: ApiUser }> {
  return apiFetch('/api/auth/username', { method: 'POST', body: JSON.stringify({ username, password }) });
}

/** `{ ok }`: a code went to the new address (`confirmEmailChange`). With two-step login on, a code goes to the
 * current address first (`verifyEmailChangeCurrent`), which earns the one to the new address. */
export function requestEmailChange(email: string, password: string): Promise<{ ok: true } | SecondFactorRequested> {
  return apiFetch('/api/auth/email/change/request', { method: 'POST', body: JSON.stringify({ email, password }) });
}

export function verifyEmailChangeCurrent(email: string, code: string): Promise<{ ok: true }> {
  return apiFetch('/api/auth/email/change/verify-current', { method: 'POST', body: JSON.stringify({ email, code }) });
}

/** Moves the address and signs every other session out. */
export function confirmEmailChange(email: string, code: string): Promise<{ user: ApiUser; endedSessions?: number }> {
  return apiFetch('/api/auth/email/change/confirm', { method: 'POST', body: JSON.stringify({ email, code }) });
}

/** Deleting your own account: with two-step login on, the password earns an emailed code first
 * (`confirmAccountDeletion`); otherwise the deletion is scheduled at once. Either way the account is then
 * signed out everywhere, this browser included. */
export function requestAccountDeletion(password: string): Promise<{ deletionDueAt: string } | SecondFactorRequested> {
  return apiFetch('/api/auth/account/deletion/request', { method: 'POST', body: JSON.stringify({ password }) });
}

export function confirmAccountDeletion(code: string): Promise<{ deletionDueAt: string }> {
  return apiFetch('/api/auth/account/deletion/confirm', { method: 'POST', body: JSON.stringify({ code }) });
}

export interface DataExport {
  id: string;
  status: 'pending' | 'running' | 'ready' | 'failed' | 'expired';
  requestedAt: string;
  completedAt: string | null;
  expiresAt: string | null;
  sizeBytes: number | null;
}

/** The latest copy of the account's data, and when another may be asked for (null: now). */
export interface DataExportStatus { latest: DataExport | null; nextRequestAt: string | null }

export function fetchDataExportStatus(): Promise<DataExportStatus> {
  return apiFetch('/api/account/data-export');
}

/** The password queues the copy, or with two-step login on earns an emailed code (`confirmDataExport`). */
export function requestDataExport(password: string): Promise<{ export: DataExport } | SecondFactorRequested> {
  return apiFetch('/api/account/data-export', { method: 'POST', body: JSON.stringify({ password }) });
}

export function confirmDataExport(code: string): Promise<{ export: DataExport }> {
  return apiFetch('/api/account/data-export/confirm', { method: 'POST', body: JSON.stringify({ code }) });
}

export const dataExportDownloadUrl = (id: string) => `/api/account/data-export/${encodeURIComponent(id)}/download`;

export function logout(): Promise<void> {
  return apiFetch('/api/auth/logout', { method: 'POST' });
}

export interface LinkPreviewData {
  url: string;
  title: string | null;
  description: string | null;
  image: string | null;
  video: string | null;
  favicon: string | null;
  siteName: string;
  themeColor: string | null;
  /** pixel size of `image` as the server measured it; absent or null when unknown */
  imageWidth?: number | null;
  imageHeight?: number | null;
  // Absent on previews stored before protocol 21 (see LinkPreviewResult in
  // server/src/modules/link-preview/preview.ts).
  type?: 'link' | 'article' | 'image' | 'video' | 'audio';
  images?: string[];
  imageAlt?: string | null;
  /** base64 ThumbHash of `image`, to paint while it loads (protocol 22) */
  imagePlaceholder?: string | null;
  /** `image` has several frames: shown still while off screen (protocol 23) */
  imageAnimated?: boolean;
  audio?: string | null;
  /** a player page on an allowlisted host, for an iframe */
  player?: string | null;
  authorName?: string | null;
  authorUrl?: string | null;
}

/** The KLIPY key and this account's customer id, for the GIF picker to call
 * KLIPY from the browser (their terms rule out proxying it through us). */
export type GifConfig = { enabled: false } | { enabled: true; apiKey: string; customerId: string };

export function fetchGifConfig(): Promise<GifConfig> {
  return apiFetch('/api/gifs/config');
}

export function fetchLinkPreview(url: string): Promise<LinkPreviewData> {
  return apiFetch(`/api/link-preview?url=${encodeURIComponent(url)}`);
}

/** Fetch a profile missing from the known-users cache. A 404 covers both nonexistent and
 * unauthorized accounts, so this endpoint does not reveal relationship state. */
export function fetchUserProfile(userId: string): Promise<{ user: PublicUser }> {
  return apiFetch(`/api/users/${userId}/profile`);
}

// ---- friends, requests, and blocks ------------------------------------------

/** The minimum a friends/requests/blocks row needs — no banner/bio, the
 * server never sends a full profile to someone not yet authorized to see one. */
export interface SocialUser {
  id: string;
  username: string;
  displayName: string;
  avatar: string;
  avatarColor: string;
  /** the Turbo name style (and theme), absent from a server before protocol 43 */
  profileStyle?: ProfileStyle | null;
}

/** A server two accounts are both members of, as a profile lists it. */
interface SharedServer { id: string; name: string; icon: string; memberCount: number }

/** What a profile shows besides the profile itself. The lists stop at a cap;
 * `total` is the full count. Empty, with no `friendsSince`, on your own profile. */
export interface ProfileDetails {
  steamConnection?: { url: string; label: string };
  memberSince: string;
  friendsSince: string | null;
  mutualFriends: { items: SocialUser[]; total: number };
  mutualServers: { items: SharedServer[]; total: number };
  /** in catalog order; missing from a server older than badges */
  badges?: HeldBadge[];
}

/** Same access, and the same 404 for "no" and "doesn't exist", as fetchUserProfile. */
export function fetchProfileDetails(userId: string, signal?: AbortSignal): Promise<ProfileDetails> {
  return apiFetch(`/api/users/${userId}/profile-details`, { signal });
}

export interface SocialEntry { user: SocialUser; at: string }
export interface SocialPage { items: SocialEntry[]; nextCursor: string | null }

export type Relation = 'self' | 'none' | 'friends' | 'outgoing' | 'incoming' | 'blocked';
export interface Relationship { relation: Relation; retryAfter: string | null }

function pageQuery(params: Record<string, string | null | undefined>): string {
  const q = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value) q.set(key, value);
  const text = q.toString();
  return text ? `?${text}` : '';
}

export function fetchFriends(cursor: string | null, q: string, status?: 'online'): Promise<SocialPage> {
  return apiFetch(`/api/friends${pageQuery({ cursor, q, status })}`);
}

export function fetchFriendRequests(direction: 'incoming' | 'outgoing', cursor: string | null, q?: string): Promise<SocialPage> {
  return apiFetch(`/api/friend-requests${pageQuery({ direction, cursor, q })}`);
}

export function fetchRequestSummary(): Promise<{ incoming: number; invitations: number }> {
  return apiFetch('/api/friend-requests/summary');
}

export function fetchBlocks(cursor: string | null): Promise<SocialPage> {
  return apiFetch(`/api/blocks${pageQuery({ cursor })}`);
}

export function fetchRelationship(userId: string): Promise<Relationship> {
  return apiFetch(`/api/relationships/${encodeURIComponent(userId)}`);
}

export type FriendRequestOutcome = 'created' | 'already_friends' | 'already_pending' | 'pending_received';

interface FriendRequestResponse { friendship: { status: string }; direction?: 'outgoing' | 'incoming' }

/** Sends a request by exact username. The server answers 201/200 with the
 * same body shape, so the outcome is derived from the body — `direction` says
 * a request was already pending (either way), an accepted status says the two
 * are already friends, anything else is a fresh request. */
export async function sendFriendRequest(username: string): Promise<FriendRequestOutcome> {
  const res = await apiFetch<FriendRequestResponse>('/api/friend-requests', { method: 'POST', body: JSON.stringify({ username }) });
  if (res.direction === 'incoming') return 'pending_received';
  if (res.direction === 'outgoing') return 'already_pending';
  return res.friendship.status === 'accepted' ? 'already_friends' : 'created';
}

export function acceptFriendRequest(userId: string): Promise<unknown> {
  return apiFetch(`/api/friend-requests/${encodeURIComponent(userId)}/accept`, { method: 'POST' });
}

export function declineFriendRequest(userId: string): Promise<unknown> {
  return apiFetch(`/api/friend-requests/${encodeURIComponent(userId)}/decline`, { method: 'POST' });
}

export function cancelFriendRequest(userId: string): Promise<unknown> {
  return apiFetch(`/api/friend-requests/${encodeURIComponent(userId)}/cancel`, { method: 'POST' });
}

export function removeFriend(userId: string): Promise<unknown> {
  return apiFetch(`/api/friendships/${encodeURIComponent(userId)}`, { method: 'DELETE' });
}

export function blockUser(userId: string): Promise<unknown> {
  return apiFetch(`/api/blocks/${encodeURIComponent(userId)}`, { method: 'POST' });
}

export function unblockUser(userId: string): Promise<unknown> {
  return apiFetch(`/api/blocks/${encodeURIComponent(userId)}`, { method: 'DELETE' });
}

// ---- server invitations (a friend's card in a DM) ---------------------------

export type InviteOutcome = 'sent' | 'already_pending' | 'already_member' | 'not_friends' | 'server_full' | 'banned' | 'unavailable';
export interface InviteResult { userId: string; outcome: InviteOutcome; invitationId?: string }

export interface ReceivedInvitationEntry {
  id: string;
  at: string;
  server: { id: string; name: string; icon: string; memberCount: number };
  inviter: SocialUser;
}

export function inviteToServer(serverId: string, userIds: string[]): Promise<{ results: InviteResult[] }> {
  return apiFetch(`/api/servers/${encodeURIComponent(serverId)}/invitations`, { method: 'POST', body: JSON.stringify({ userIds }) });
}

/** Asks a member who can join a voice channel to come in, as a card in your DM with them. */
export function inviteToCall(conversationId: string, userId: string): Promise<{ ok: true }> {
  return apiFetch(`/api/calls/${encodeURIComponent(conversationId)}/invites`, { method: 'POST', body: JSON.stringify({ userId }) });
}

export function fetchReceivedInvitations(cursor: string | null, q?: string): Promise<{ items: ReceivedInvitationEntry[]; nextCursor: string | null }> {
  return apiFetch(`/api/server-invitations${pageQuery({ cursor, q })}`);
}

// ---- notifications (bell) ----------------------------------------------------

type NotificationKind = 'friend_request' | 'friend_accepted' | 'server_invitation' | 'mention';
export interface NotificationEntry {
  id: string;
  kind: NotificationKind;
  at: string;
  read: boolean;
  friendshipId: string | null;
  invitationId: string | null;
  actor: SocialUser | null;
  server: { id: string; name: string; icon: string } | null;
  // only for mentions: where it was and the start of what was said
  mention?: {
    messageId: number; excerpt: string;
    conversation: { id: string; type: 'direct' | 'text' | 'voice'; name: string; serverId: string | null; serverName: string; serverIcon: string };
  } | null;
}

export function fetchNotifications(cursor: string | null): Promise<{ items: NotificationEntry[]; nextCursor: string | null }> {
  return apiFetch(`/api/notifications${pageQuery({ cursor })}`);
}

export function fetchUnreadNotificationCount(): Promise<{ unread: number }> {
  return apiFetch('/api/notifications/summary');
}

export function deleteNotification(id: string): Promise<{ deleted: number }> {
  return apiFetch(`/api/notifications/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export function clearNotifications(): Promise<{ deleted: number }> {
  return apiFetch('/api/notifications', { method: 'DELETE' });
}

export function markNotificationsRead(input: { ids: string[] } | { all: true }): Promise<{ marked: number }> {
  return apiFetch('/api/notifications/read', { method: 'POST', body: JSON.stringify(input) });
}

export function acceptInvitation(id: string): Promise<{ invitation: InvitationCard }> {
  return apiFetch(`/api/server-invitations/${encodeURIComponent(id)}/accept`, { method: 'POST' });
}

export function declineInvitation(id: string): Promise<{ invitation: InvitationCard }> {
  return apiFetch(`/api/server-invitations/${encodeURIComponent(id)}/decline`, { method: 'POST' });
}

export function revokeInvitation(id: string): Promise<{ invitation: InvitationCard }> {
  return apiFetch(`/api/server-invitations/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

// ---- reports ----------------------------------------------------------------

export function submitReport(input: { targetType: 'user' | 'server' | 'message'; targetId: string; category: string; details: string }): Promise<{ ok: true }> {
  return apiFetch('/api/reports', { method: 'POST', body: JSON.stringify(input) });
}

