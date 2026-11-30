import crypto from 'node:crypto';
import { eq, sql } from 'drizzle-orm';
import { db } from '../../db/client.js';
import { users, type User } from '../../db/schema.js';
import { DUMMY_HASH } from '../auth/password.js';
import { isReservedUsername, isValidUsername } from '../auth/usernameRules.js';
import { sanitizeAvatarColor, sanitizeBio, sanitizeDisplayName } from '../profile/sanitize.js';
import { deleteAvatarFile } from '../attachments/attachmentCleanup.js';
import { participants } from '../presence/participants.js';
import { refreshKnownPeers } from '../presence/knownPeers.js';
import { recordAudit, type AuditActor } from '../admin/auditLog.js';
import { lockActingAdmin } from '../admin/adminActor.js';
import { logger } from '../../lib/logger.js';

const log = logger.child({ component: 'official' });

// Overcord's own account: the one that announces things to everyone (announcements.ts), like Discord's
// system account. An admin creates and edits it in the panel; nobody signs in to it (its password hash
// matches no password and login refuses it anyway), nobody can befriend it, so its DMs stay read-only.

export interface OfficialAccount {
  id: string;
  username: string;
  displayName: string;
  avatar: string;
  avatarColor: string;
  bio: string;
  /** 16:9, like every profile banner; '' for none */
  banner: string;
}

function toOfficial(u: User): OfficialAccount {
  return { id: u.id, username: u.username, displayName: u.displayName || u.username, avatar: u.avatar, avatarColor: u.avatarColor, bio: u.bio, banner: u.banner };
}

export async function findOfficialUser(): Promise<User | null> {
  const [row] = await db.select().from(users).where(eq(users.official, true)).limit(1);
  return row ?? null;
}

export async function getOfficialAccount(): Promise<OfficialAccount | null> {
  const user = await findOfficialUser();
  return user ? toOfficial(user) : null;
}

/** Everyone online who already has the official account among their known peers gets its new profile. */
async function republishOfficialProfile(officialId: string): Promise<void> {
  const viewers = new Set<string>();
  for (const p of participants.values()) if (p.knownPeerIds.has(officialId)) viewers.add(p.userId);
  await refreshKnownPeers([...viewers]);
}

type Ctx = { actor: AuditActor; requestId: string };
export type OfficialActionResult =
  | { code: 'ok'; account: OfficialAccount }
  | { code: 'forbidden' | 'official_exists' | 'invalid_username' | 'username_taken' | 'not_found' };

export async function createOfficialAccount(ctx: Ctx, input: { username: string; displayName: string }): Promise<OfficialActionResult> {
  const username = input.username.trim();
  if (!isValidUsername(username)) return { code: 'invalid_username' };
  if (isReservedUsername(username)) return { code: 'username_taken' };
  const displayName = sanitizeDisplayName(input.displayName);
  return db.transaction(async (tx): Promise<OfficialActionResult> => {
    if (!(await lockActingAdmin(tx, ctx.actor.id))) return { code: 'forbidden' };
    const [existing] = await tx.select({ id: users.id }).from(users).where(eq(users.official, true)).limit(1);
    if (existing) return { code: 'official_exists' };
    const [taken] = await tx.select({ id: users.id }).from(users).where(sql`lower(${users.username}) = ${username.toLowerCase()}`).limit(1);
    if (taken) return { code: 'username_taken' };
    const [row] = await tx.insert(users).values({
      id: crypto.randomUUID(), username, displayName, passwordHash: DUMMY_HASH, official: true, avatarColor: 'blurple',
    }).returning();
    await recordAudit({ actor: ctx.actor, action: 'official.create', targetType: 'user', targetId: row!.id, targetLabel: username, requestId: ctx.requestId }, tx);
    return { code: 'ok', account: toOfficial(row!) };
  });
}

/** A stored banner and, when it is animated, its still first frame; '' clears both. */
export type OfficialBanner = { banner: string; poster: string } | '';

export async function updateOfficialProfile(ctx: Ctx, input: { displayName?: unknown; bio?: unknown; avatarColor?: unknown; avatar?: string; banner?: OfficialBanner }): Promise<OfficialActionResult> {
  const outcome = await db.transaction(async (tx): Promise<OfficialActionResult & { oldFiles?: string[] }> => {
    if (!(await lockActingAdmin(tx, ctx.actor.id))) return { code: 'forbidden' };
    const [current] = await tx.select().from(users).where(eq(users.official, true)).for('update').limit(1);
    if (!current) return { code: 'not_found' };
    const next = {
      displayName: input.displayName === undefined ? current.displayName : sanitizeDisplayName(input.displayName) || current.username,
      bio: input.bio === undefined ? current.bio : sanitizeBio(input.bio),
      avatarColor: input.avatarColor === undefined ? current.avatarColor : sanitizeAvatarColor(input.avatarColor),
      avatar: input.avatar === undefined ? current.avatar : input.avatar,
      avatarPoster: input.avatar === undefined ? current.avatarPoster : '',
      banner: input.banner === undefined ? current.banner : input.banner ? input.banner.banner : '',
      bannerPoster: input.banner === undefined ? current.bannerPoster : input.banner ? input.banner.poster : '',
    };
    const [row] = await tx.update(users).set({ ...next, updatedAt: new Date() }).where(eq(users.id, current.id)).returning();
    await recordAudit({
      actor: ctx.actor, action: 'official.update', targetType: 'user', targetId: current.id, targetLabel: current.username,
      detail: { fields: Object.keys(input).filter((key) => input[key as keyof typeof input] !== undefined) }, requestId: ctx.requestId,
    }, tx);
    // the replaced pictures, once nothing points at them any more
    const oldFiles = (['avatar', 'avatarPoster', 'banner', 'bannerPoster'] as const)
      .filter((field) => current[field] && current[field] !== next[field]).map((field) => current[field]);
    return { code: 'ok', account: toOfficial(row!), oldFiles };
  });
  if (outcome.code !== 'ok') return outcome;
  for (const file of outcome.oldFiles ?? []) deleteAvatarFile(file).catch((err) => log.error('failed to delete an old official picture', err));
  void republishOfficialProfile(outcome.account.id);
  return { code: 'ok', account: outcome.account };
}
