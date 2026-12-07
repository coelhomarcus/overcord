import { i18n as uiI18n } from '@/shared/i18n';
import { apiFetch, ApiError } from '@/shared/api/api';
import type { SocialUser } from '@/shared/api/api';
import { describeApiError } from '@/shared/api/errorText';
import { uploadWithProgress } from '@/shared/lib/uploadWithProgress';

/** The feature's own refusals, by API code. */
function getSoundErrorText(translate = uiI18n.getFixedT(null, 'soundboard')): Partial<Record<string, string>> {
  return {
    invalid_sound: translate('optionCouldNotReadThatAudio'),
    sound_too_long: translate('optionTheSoundCanBeUpToFiveSeconds'),
    soundboard_full: translate('optionTheServerSAlreadyUsedAllTheSoundSpaces'),
  };
}

// Mirrors server/src/modules/soundboard/soundboard.ts.
export const MAX_SOUND_DURATION_MS = 5000;
export const MAX_SOUND_NAME_LEN = 32;

export interface ServerSound {
  id: string;
  name: string;
  emoji: string;
  volume: number;
  durationMs: number;
  createdAt: number;
  uploader: SocialUser | null;
}

export interface SoundDetails {
  name: string;
  emoji: string;
  volume: number;
}

const base = (serverId: string) => `/api/servers/${encodeURIComponent(serverId)}/sounds`;

/** `token` is what a play from another server came with: it opens the file
 * for listeners who aren't members there. */
export function soundFileUrl(serverId: string, soundId: string, token?: string): string {
  const url = `${base(serverId)}/${encodeURIComponent(soundId)}/file`;
  return token ? `${url}?token=${encodeURIComponent(token)}` : url;
}

export interface SoundboardServer {
  serverId: string;
  /** CREATE_EXPRESSIONS there */
  canAdd: boolean;
  sounds: ServerSound[];
}

/** Every server whose soundboard the account may use, in the rail's order. */
export function fetchMySounds(): Promise<{ maxSounds: number; servers: SoundboardServer[] }> {
  return apiFetch('/api/me/sounds');
}

export function fetchServerSounds(serverId: string): Promise<{ sounds: ServerSound[]; maxSounds: number }> {
  return apiFetch(base(serverId));
}

export async function uploadServerSound(serverId: string, wav: Blob, details: SoundDetails, onProgress?: (fraction: number) => void): Promise<ServerSound> {
  const query = new URLSearchParams({ name: details.name, emoji: details.emoji, volume: String(details.volume) });
  const { sound } = await uploadWithProgress<{ sound: ServerSound }>({
    url: `${base(serverId)}?${query}`,
    file: wav,
    headers: { 'Content-Type': 'audio/wav' },
    onProgress,
  });
  return sound;
}

export async function updateServerSound(serverId: string, soundId: string, details: SoundDetails): Promise<ServerSound> {
  const { sound } = await apiFetch<{ sound: ServerSound }>(`${base(serverId)}/${encodeURIComponent(soundId)}`, {
    method: 'PATCH',
    body: JSON.stringify(details),
  });
  return sound;
}

export function deleteServerSound(serverId: string, soundId: string): Promise<void> {
  return apiFetch(`${base(serverId)}/${encodeURIComponent(soundId)}`, { method: 'DELETE' });
}


/** The soundboard's own refusals in its words; anything
 * else goes through the shared error copy. */
export function describeSoundboardError(error: unknown, fallback: string): string {
  return (error instanceof ApiError && getSoundErrorText()[error.code]) || describeApiError(error, fallback);
}
