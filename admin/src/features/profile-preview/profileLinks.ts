import type { CSSProperties } from 'react';
import { colorFor } from '@/shared/Avatar';

// The app's link recognition (web/src/features/profile/profileLinks.tsx), so the preview names each
// link as the profile does. The marks are in brandLogos.tsx.

export type LinkKind =
  | 'youtube' | 'twitter' | 'twitch' | 'instagram' | 'github' | 'linkedin' | 'tiktok' | 'spotify' | 'discord'
  | 'steam' | 'reddit' | 'facebook' | 'threads' | 'bluesky' | 'telegram' | 'soundcloud' | 'pinterest'
  | 'snapchat' | 'kick' | 'epicgames' | 'xbox' | 'behance' | 'dribbble' | 'vk' | 'whatsapp'
  | 'myanimelist' | 'igdb' | 'generic';

export interface LinkInfo { url: string; kind: LinkKind; label: string }

const hostMatches = (host: string, domain: string) => host === domain || host.endsWith(`.${domain}`);

const SITES: Array<[test: (host: string) => boolean, kind: LinkKind, label: string]> = [
  [(h) => hostMatches(h, 'youtube.com') || h === 'youtu.be', 'youtube', 'YouTube'],
  [(h) => hostMatches(h, 'twitter.com') || hostMatches(h, 'x.com'), 'twitter', 'X / Twitter'],
  [(h) => hostMatches(h, 'twitch.tv'), 'twitch', 'Twitch'],
  [(h) => hostMatches(h, 'instagram.com'), 'instagram', 'Instagram'],
  [(h) => hostMatches(h, 'myanimelist.net'), 'myanimelist', 'MyAnimeList'],
  [(h) => hostMatches(h, 'github.com'), 'github', 'GitHub'],
  [(h) => hostMatches(h, 'linkedin.com'), 'linkedin', 'LinkedIn'],
  [(h) => hostMatches(h, 'tiktok.com'), 'tiktok', 'TikTok'],
  [(h) => hostMatches(h, 'spotify.com'), 'spotify', 'Spotify'],
  [(h) => hostMatches(h, 'discord.com') || hostMatches(h, 'discord.gg'), 'discord', 'Discord'],
  [(h) => hostMatches(h, 'steamcommunity.com') || hostMatches(h, 'steampowered.com'), 'steam', 'Steam'],
  [(h) => hostMatches(h, 'reddit.com'), 'reddit', 'Reddit'],
  [(h) => hostMatches(h, 'facebook.com') || hostMatches(h, 'fb.com'), 'facebook', 'Facebook'],
  [(h) => hostMatches(h, 'threads.net'), 'threads', 'Threads'],
  [(h) => hostMatches(h, 'bsky.app'), 'bluesky', 'Bluesky'],
  [(h) => hostMatches(h, 'telegram.org') || hostMatches(h, 'telegram.me') || h === 't.me', 'telegram', 'Telegram'],
  [(h) => hostMatches(h, 'soundcloud.com'), 'soundcloud', 'SoundCloud'],
  [(h) => hostMatches(h, 'pinterest.com'), 'pinterest', 'Pinterest'],
  [(h) => hostMatches(h, 'snapchat.com'), 'snapchat', 'Snapchat'],
  [(h) => hostMatches(h, 'kick.com'), 'kick', 'Kick'],
  [(h) => hostMatches(h, 'epicgames.com'), 'epicgames', 'Epic Games'],
  [(h) => hostMatches(h, 'xbox.com'), 'xbox', 'Xbox'],
  [(h) => hostMatches(h, 'behance.net'), 'behance', 'Behance'],
  [(h) => hostMatches(h, 'dribbble.com'), 'dribbble', 'Dribbble'],
  [(h) => hostMatches(h, 'vk.com'), 'vk', 'VK'],
  [(h) => hostMatches(h, 'whatsapp.com') || h === 'wa.me', 'whatsapp', 'WhatsApp'],
];

export function linkInfo(rawUrl: string): LinkInfo | null {
  let url: URL;
  try { url = new URL(rawUrl); } catch { return null; }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
  const host = url.hostname.toLowerCase().replace(/^www\./, '');
  const site = SITES.find(([test]) => test(host));
  return site ? { url: rawUrl, kind: site[1], label: site[2] } : { url: rawUrl, kind: 'generic', label: host || 'Link' };
}

// 16:9, the shape every banner is cropped to and shown in
export const BANNER_ASPECT_RATIO = 16 / 9;

export function bannerStyle(user: { id: string; avatarColor: string; banner: string }): CSSProperties {
  if (!user.banner) return { background: colorFor(user.id, user.avatarColor) };
  return {
    backgroundImage: `linear-gradient(180deg, rgba(0,0,0,0.04), rgba(0,0,0,0.24)), url(${JSON.stringify(user.banner)})`,
    backgroundPosition: 'center',
    backgroundSize: 'cover',
  };
}
