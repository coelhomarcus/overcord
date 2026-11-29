import { useOptionalRoomSelector, useRoom } from '@/state/RoomContext';
import { formatSizeLimit } from '@/shared/lib/formatBytes';
import type { TurboSizes } from './turboText';
import { useHasTurbo } from './useTurbo';

export interface AttachmentLimit {
  /** the largest file the account may send now */
  maxBytes: number;
  /** what Turbo would allow, when it is more and the account lacks it: the upsell's figure */
  turboBytes: number | null;
}

/** The account's attachment limit, following its plan: it drops back to the free one the moment Turbo
 * ends. A server from before Turbo sends one limit for everyone, and that is all there is. The server
 * checks the size again at upload. */
export function useAttachmentLimit(): AttachmentLimit {
  const { maxAttachmentBytes, attachmentLimits } = useRoom('maxAttachmentBytes', 'attachmentLimits');
  const turbo = useHasTurbo();
  if (!attachmentLimits) return { maxBytes: maxAttachmentBytes, turboBytes: null };
  if (turbo) return { maxBytes: attachmentLimits.turbo, turboBytes: null };
  return { maxBytes: attachmentLimits.free, turboBytes: attachmentLimits.turbo > attachmentLimits.free ? attachmentLimits.turbo : null };
}

// what the server sends by default (FREE_/TURBO_MAX_ATTACHMENT_BYTES), until its own numbers arrive
const DEFAULT_SIZES = { free: 8 * 1024 * 1024, turbo: 256 * 1024 * 1024 };

/** Both plans' largest file as the Turbo texts write them, from what this server really takes. */
export function useTurboSizes(): TurboSizes {
  const limits = useOptionalRoomSelector((room) => room.attachmentLimits) ?? DEFAULT_SIZES;
  return { free: formatSizeLimit(limits.free), turbo: formatSizeLimit(limits.turbo) };
}
