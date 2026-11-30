// A banner is 16:9 everywhere the app draws one (web/src/features/profile/profileLinks.tsx,
// BANNER_ASPECT_RATIO). The panel shows the picture filling a 16:9 frame, as `object-fit: cover`
// with `object-position` at `position`, and sends the server the same rectangle in the picture's
// own pixels to crop.

export const BANNER_ASPECT = 16 / 9;

export interface CropRect { left: number; top: number; width: number; height: number }

/** Which way the picture overflows the frame, and so which way it can be moved; none when it fits exactly. */
export function bannerAxis(width: number, height: number): 'x' | 'y' | null {
  const ratio = width / height;
  if (Math.abs(ratio - BANNER_ASPECT) < 0.001) return null;
  return ratio > BANNER_ASPECT ? 'x' : 'y';
}

/** The 16:9 rectangle of a `width`×`height` picture at `position` (0 to 1 along the overflowing axis). */
export function bannerCrop(width: number, height: number, position: number): CropRect {
  const at = Math.min(1, Math.max(0, position));
  if (width / height > BANNER_ASPECT) {
    const cropWidth = Math.round(height * BANNER_ASPECT);
    return { left: Math.round((width - cropWidth) * at), top: 0, width: cropWidth, height };
  }
  const cropHeight = Math.round(width / BANNER_ASPECT);
  return { left: 0, top: Math.round((height - cropHeight) * at), width, height: cropHeight };
}

/** `?crop=` as the server reads it (server/src/modules/attachments/imageCrop.ts, parseCropParam). */
export const cropParam = (rect: CropRect) => `${rect.left},${rect.top},${rect.width},${rect.height}`;
