import { config } from '../../config/env.js';
import { hasTurbo } from './turboRepository.js';

// What Turbo lifts, decided here alone. The web app mirrors these numbers only to show the limits.

/** The largest attachment, by plan. */
function attachmentLimitFor(turbo: boolean): number {
  return turbo ? config.TURBO_MAX_ATTACHMENT_BYTES : config.FREE_MAX_ATTACHMENT_BYTES;
}

/** The largest attachment this account may upload right now. */
export async function maxAttachmentBytesFor(userId: string): Promise<number> {
  return attachmentLimitFor(await hasTurbo(userId));
}

/** Both plans' limits, for the composer to say what Turbo would allow. */
export function attachmentLimits(): { free: number; turbo: number } {
  return { free: config.FREE_MAX_ATTACHMENT_BYTES, turbo: config.TURBO_MAX_ATTACHMENT_BYTES };
}

/** Without Turbo, every still picture is stored compressed (attachments/attachmentCompression.ts). */
export async function mustCompressImages(userId: string): Promise<boolean> {
  return !(await hasTurbo(userId));
}

// The largest screen share without Turbo, either way round (a portrait monitor turns it): 1080p.
const FREE_SHARE_LONG_SIDE = 1920;
const FREE_SHARE_SHORT_SIDE = 1080;

/** Whether a screen share this size is past the free plan. The size is what the publisher reports, and
 * the frame rate is not reported at all, so this only catches a page that ignores its own limit. */
export function shareExceedsFreePlan(width: number, height: number): boolean {
  return Math.max(width, height) > FREE_SHARE_LONG_SIDE || Math.min(width, height) > FREE_SHARE_SHORT_SIDE;
}

/** Without Turbo, a server's emojis, stickers and sounds go only in that server's own conversations
 * and calls: never in another server, nor in a DM. With it, those of every server the account is in. */
export async function canUseForeignExpressions(userId: string): Promise<boolean> {
  return hasTurbo(userId);
}
