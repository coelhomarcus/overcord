import type { CSSProperties } from 'react';
import { colorFor } from '@/shared/Avatar';

// 16:9: the shape a banner is cropped to, stored in and shown in everywhere
// (profile, card, the panel beside a DM, the member popout), so nothing the
// person framed in the crop is cut off. A call tile fills its own shape with it
// as a background (`background-size: cover`, see Tile.tsx).
export const BANNER_ASPECT_RATIO = 16 / 9;

export function bannerStyle(user: { id: string; avatarColor: string; banner: string }): CSSProperties {
  const accent = colorFor(user.id, user.avatarColor);
  if (!user.banner) return { background: accent };
  return {
    backgroundImage: `linear-gradient(180deg, rgba(0,0,0,0.04), rgba(0,0,0,0.24)), url(${JSON.stringify(user.banner)})`,
    backgroundPosition: 'center',
    backgroundSize: 'cover',
  };
}
