// Pure decisions for administrative actions — no DB, so the rules that keep
// the instance administrable (never lock out the last admin, never act on
// yourself) are testable on their own. The callers enforce them INSIDE the
// transaction that holds the relevant row locks.

export type UserAction = 'suspend' | 'reactivate' | 'delete';
export type UserActionDecision = 'allow' | 'self' | 'last_admin' | 'already_suspended' | 'not_suspended';

export function decideUserAction(input: {
  action: UserAction;
  actorId: string;
  targetId: string;
  targetRole: string;
  targetStatus: string;
  /** Active admins BEFORE the action, the target included when it is one. */
  activeAdminCount: number;
}): UserActionDecision {
  const { action, actorId, targetId, targetRole, targetStatus, activeAdminCount } = input;
  if (action === 'reactivate') return targetStatus === 'suspended' ? 'allow' : 'not_suspended';
  if (actorId === targetId) return 'self';
  if (action === 'suspend' && targetStatus === 'suspended') return 'already_suspended';
  const removesAnActiveAdmin = targetRole === 'admin' && targetStatus === 'active';
  if (removesAnActiveAdmin && activeAdminCount <= 1) return 'last_admin';
  return 'allow';
}

export type AdminRoleAction = 'grant' | 'revoke';
export type AdminRoleDecision = 'allow' | 'self' | 'last_admin' | 'already_admin' | 'not_admin' | 'target_inactive';

/** Granting or removing the admin role. Granting needs an active, non-admin
 * account. Removing needs an admin, is never done on yourself (no lockout by
 * accident) and can never take the last ACTIVE admin. */
export function decideAdminRoleChange(input: {
  action: AdminRoleAction; actorId: string; targetId: string; targetRole: string; targetStatus: string; activeAdminCount: number;
}): AdminRoleDecision {
  const { action, actorId, targetId, targetRole, targetStatus, activeAdminCount } = input;
  if (action === 'grant') {
    if (targetStatus !== 'active') return 'target_inactive';
    return targetRole === 'admin' ? 'already_admin' : 'allow';
  }
  if (targetRole !== 'admin') return 'not_admin';
  if (actorId === targetId) return 'self';
  if (targetStatus === 'active' && activeAdminCount <= 1) return 'last_admin';
  return 'allow';
}

/** Successor when a server's owner disappears (§7.4): oldest membership first,
 * ties broken by user id, never the departing owner. null = nobody left. */
export function pickSuccessor(members: { userId: string; joinedAt: Date }[], departingId: string): string | null {
  const candidates = members
    .filter((m) => m.userId !== departingId)
    .sort((a, b) => a.joinedAt.getTime() - b.joinedAt.getTime() || (a.userId < b.userId ? -1 : a.userId > b.userId ? 1 : 0));
  return candidates[0]?.userId ?? null;
}

/** Actions that need a written justification (§7.5). */
const REASON_MIN_LENGTH = 3;
const REASON_MAX_LENGTH = 500;

export function normalizeReason(raw: unknown): string | null {
  const reason = String(raw == null ? '' : raw).replace(/\s+/g, ' ').trim();
  return reason.length >= REASON_MIN_LENGTH && reason.length <= REASON_MAX_LENGTH ? reason : null;
}

const DAY_MS = 24 * 60 * 60 * 1000;
/** The lengths an admin picks from when granting Turbo. */
const TURBO_GRANT_DURATIONS = { '1d': DAY_MS, '7d': 7 * DAY_MS, '30d': 30 * DAY_MS, '365d': 365 * DAY_MS } as const;
// a date picked by hand may be at most this far ahead, so a typo never grants years
export const TURBO_GRANT_MAX_AHEAD_MS = 366 * DAY_MS;

export type TurboGrantPeriod = { durationMs: number } | { endsAt: Date };

/** Reads what an admin asked for: `duration` ('1d', '7d', '30d' or '365d'), added after the account's current
 * Turbo, or `until`, a moment ahead (at most TURBO_GRANT_MAX_AHEAD_MS) the Turbo should run until.
 * null when neither is valid. */
export function parseTurboGrantPeriod(body: Record<string, unknown>, now = new Date()): TurboGrantPeriod | null {
  const { duration, until } = body;
  // one or the other: a request with both is not something the panel sends
  if (duration !== undefined) {
    if (until !== undefined || typeof duration !== 'string' || !Object.hasOwn(TURBO_GRANT_DURATIONS, duration)) return null;
    return { durationMs: TURBO_GRANT_DURATIONS[duration as keyof typeof TURBO_GRANT_DURATIONS] };
  }
  if (typeof until !== 'string') return null;
  const endsAt = new Date(until);
  const ahead = endsAt.getTime() - now.getTime();
  return Number.isFinite(ahead) && ahead > 0 && ahead <= TURBO_GRANT_MAX_AHEAD_MS ? { endsAt } : null;
}
