import crypto from 'node:crypto';

// Link preview images carry a URL found by the server and signed with the instance's key.
// YouTube thumbnails use a video ID on a fixed host.

export const MEDIA_PROXY_PATH = '/api/media-proxy';
type SignedKind = 'preview';
const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;
const MAX_TARGET_LENGTH = 2048;
// 128 bits: unguessable, and short enough to keep the address readable
const SIGNATURE_LENGTH = 22;

let key: Buffer | null = null;

/** Set once at boot (mediaProxyKey.ts). Until then — scripts, unit tests of
 * other modules — the signed builders hand back the original URL. */
export function setMediaProxyKey(value: Buffer | null): void {
  key = value;
}

function sign(kind: SignedKind, target: string): string {
  return crypto.createHmac('sha256', key!).update(`${kind}\n${target}`).digest('base64url').slice(0, SIGNATURE_LENGTH);
}

/** The URL a signed preview may fetch. */
export function allowedTarget(raw: string): URL | null {
  if (raw.length > MAX_TARGET_LENGTH) return null;
  let url: URL;
  try { url = new URL(raw); } catch { return null; }
  if (url.username || url.password) return null;
  return url.protocol === 'https:' || url.protocol === 'http:' ? url : null;
}

/** The proxied address of a picture the server is about to send, or null
 * when the URL is not one this kind may fetch (it is dropped rather than
 * handed to the browser as is). */
export function proxiedImageUrl(kind: SignedKind, url: string | null | undefined): string | null {
  if (!url) return null;
  if (url.startsWith(`${MEDIA_PROXY_PATH}/`)) return url;
  if (!key) return url;
  const target = allowedTarget(url);
  if (!target) return null;
  const href = target.href;
  // the URL rides in the query: base64 makes it a third longer, and a path
  // segment past Fastify's 100 characters is a 414
  return `${MEDIA_PROXY_PATH}/${kind}/${sign(kind, href)}?u=${Buffer.from(href, 'utf8').toString('base64url')}`;
}

/** The URL a signed address stands for, or null for a tampered, foreign or
 * malformed one. */
export function verifiedTarget(kind: string, signature: string, encoded: unknown): URL | null {
  if (typeof encoded !== 'string' || !key || kind !== 'preview' || encoded.length > MAX_TARGET_LENGTH * 2) return null;
  if (!/^[A-Za-z0-9_-]+$/.test(encoded)) return null;
  const href = Buffer.from(encoded, 'base64url').toString('utf8');
  const expected = Buffer.from(sign(kind, href));
  const given = Buffer.from(signature);
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) return null;
  return allowedTarget(href);
}

function isYoutubeId(value: string): boolean {
  return YOUTUBE_ID.test(value);
}

/** The upstream of a YouTube thumbnail address, or null. */
export function youtubeThumbnailUpstream(videoId: string): string | null {
  return isYoutubeId(videoId) ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : null;
}
