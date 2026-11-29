import type { ComponentType } from 'react';
import { FaLinkedin, FaXbox } from 'react-icons/fa6';
import {
  SiBehance, SiBluesky, SiDiscord, SiDribbble, SiEpicgames, SiFacebook, SiGithub, SiIgdb, SiInstagram, SiKick, SiMyanimelist,
  SiPinterest, SiReddit, SiSnapchat, SiSoundcloud, SiSpotify, SiSteam, SiTelegram, SiThreads, SiTiktok, SiTwitch, SiVk, SiWhatsapp,
  SiX, SiYoutube,
} from 'react-icons/si';
import { LinkIcon } from '@/shared/ui/icons';
import type { LinkKind } from './profileLinks';

// The app's brand marks (web/src/features/profile/brandLogos.tsx). The app draws some in full colour
// from another icon set; here each one is the brand's glyph in its colour.

type Glyph = ComponentType<{ size?: number; color?: string }>;
const BRANDS: Record<Exclude<LinkKind, 'generic'>, { Icon: Glyph; color?: string }> = {
  youtube: { Icon: SiYoutube, color: '#ff0033' }, twitter: { Icon: SiX }, twitch: { Icon: SiTwitch, color: '#9146ff' },
  instagram: { Icon: SiInstagram, color: '#ff0069' }, github: { Icon: SiGithub }, myanimelist: { Icon: SiMyanimelist },
  igdb: { Icon: SiIgdb, color: '#9147ff' }, linkedin: { Icon: FaLinkedin, color: '#0a66c2' }, tiktok: { Icon: SiTiktok },
  spotify: { Icon: SiSpotify, color: '#1ed760' }, discord: { Icon: SiDiscord, color: '#5865f2' }, steam: { Icon: SiSteam },
  reddit: { Icon: SiReddit, color: '#ff4500' }, facebook: { Icon: SiFacebook, color: '#0866ff' }, threads: { Icon: SiThreads },
  bluesky: { Icon: SiBluesky, color: '#1185fe' }, telegram: { Icon: SiTelegram, color: '#26a5e4' },
  soundcloud: { Icon: SiSoundcloud, color: '#ff5500' }, pinterest: { Icon: SiPinterest, color: '#e60023' },
  snapchat: { Icon: SiSnapchat, color: '#fffc00' }, kick: { Icon: SiKick, color: '#53fc18' }, epicgames: { Icon: SiEpicgames },
  xbox: { Icon: FaXbox }, behance: { Icon: SiBehance, color: '#1769ff' }, dribbble: { Icon: SiDribbble, color: '#ea4c89' },
  vk: { Icon: SiVk, color: '#0077ff' }, whatsapp: { Icon: SiWhatsapp, color: '#25d366' },
};

/** A service's glyph in the text colour, for marks laid over art or inside a chip. */
export function BrandIcon({ kind, size = 17 }: { kind: LinkKind; size?: number }) {
  if (kind === 'generic') return <LinkIcon aria-hidden size={size} />;
  const { Icon } = BRANDS[kind];
  return <Icon size={size} />;
}

/** A service's logo in its own colour, for lists of accounts. */
export function BrandLogo({ kind, size = 17 }: { kind: LinkKind; size?: number }) {
  // MyAnimeList's blue is too dark for a glyph on the profile's surfaces: its app icon instead
  if (kind === 'myanimelist') {
    return (
      <span aria-hidden className="grid place-items-center rounded-[22%] bg-[#2e51a2] text-white" style={{ width: size, height: size }}>
        <SiMyanimelist size={Math.round(size * 0.8)} />
      </span>
    );
  }
  if (kind === 'generic') return <LinkIcon aria-hidden size={size} />;
  const { Icon, color } = BRANDS[kind];
  return <Icon size={size} color={color} />;
}
