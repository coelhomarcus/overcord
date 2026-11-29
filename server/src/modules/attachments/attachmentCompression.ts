import fs from 'node:fs/promises';
import { decodeUntrusted, fitsDecodeLimits, readImageHeader } from '../../lib/imageLimits.js';
import { logger } from '../../lib/logger.js';

const log = logger.child({ component: 'attachments' });

// Without Turbo, a photo is always sent compressed. The page compresses it before uploading, but a
// modified page could skip that, so the server re-encodes what it stores. Only stills: an animation is
// costly to re-encode and Discord leaves them too. The quality matches the page's (compressImageFile.ts).

/** What the declared type must be for the file to be treated, and shown, as a picture. */
export const COMPRESSIBLE_IMAGE_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
// what the bytes really are, whatever the name or declared type says
const COMPRESSIBLE_FORMATS = new Set(['jpeg', 'png', 'webp']);
const WEBP_QUALITY = 80;

/** The name a re-encoded picture takes: its extension becomes .webp. */
export function webpFileName(name: string): string {
  const base = name.replace(/\.[^./\\]*$/, '');
  return `${base || 'imagem'}.webp`;
}

/** Re-encodes the still picture at `path` to WebP in place, with the EXIF orientation applied (and the
 * rest of its metadata, location included, left out), when that makes it smaller. Returns the new size,
 * or null when the file stays as it was: not a still JPEG/PNG/WebP, past the decode limits, already
 * smaller than its WebP, or anything failed (the upload still goes, uncompressed). */
export async function compressStillImage(path: string, originalSize: number): Promise<number | null> {
  // written beside it first, so a crash halfway never leaves a truncated file under the real name
  const temporary = `${path}.webp-tmp`;
  try {
    const meta = await readImageHeader(path);
    if (!meta.format || !COMPRESSIBLE_FORMATS.has(meta.format) || (meta.pages ?? 1) > 1) return null;
    if (!fitsDecodeLimits(meta)) {
      log.info('compression skipped: image past the decode limits', { width: meta.width, height: meta.height });
      return null;
    }
    const encoded = await decodeUntrusted(path, false).rotate().webp({ quality: WEBP_QUALITY }).toBuffer();
    if (encoded.length >= originalSize) return null;
    await fs.writeFile(temporary, encoded);
    await fs.rename(temporary, path);
    return encoded.length;
  } catch (err) {
    // the orphan sweep only knows file ids, so a leftover here would stay forever
    await fs.unlink(temporary).catch(() => {});
    log.warn('compression failed, keeping the original', { err: err instanceof Error ? err.message : String(err) });
    return null;
  }
}
