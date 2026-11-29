import { apiFetch, ApiError } from '@/shared/api/api';
import type { SocialUser } from '@/shared/api/api';
import { describeApiError } from '@/shared/api/errorText';
import { uploadWithProgress } from '@/shared/lib/uploadWithProgress';
import { cropParam, type CropRect } from '@/shared/lib/imageCrop';

/** The feature's own refusals, by API code. */
const EMOJI_ERROR_TEXT: Partial<Record<string, string>> = {
  invalid_emoji_name: 'O nome precisa ter de 2 a 32 letras minúsculas, números ou _.',
  invalid_image: 'Não foi possível ler essa imagem. Use PNG, JPEG, GIF ou WebP.',
  invalid_crop: 'Recorte fora dos limites da imagem.',
  emoji_too_large: 'Esse emoji fica pesado demais. Tente uma animação mais curta.',
  emoji_name_taken: 'Já existe um emoji com esse nome nesse servidor.',
  emojis_full: 'O servidor já usou todos os espaços desse tipo de emoji.',
};

// Mirrors server/src/modules/emojis/serverEmojis.ts.
export const EMOJI_NAME_RE = /^[a-z0-9_]{2,32}$/;
// Mirrors MAX_EMOJI_UPLOAD_BYTES in server/src/modules/emojis/emojiFile.ts: the original file, before the crop.
export const MAX_EMOJI_UPLOAD_BYTES = 12 * 1024 * 1024;

export interface ServerEmoji {
  id: string;
  name: string;
  animated: boolean;
  createdAt: number;
  uploader: SocialUser | null;
}

export interface EmojiLimits {
  static: number;
  animated: number;
}

const base = (serverId: string) => `/api/servers/${encodeURIComponent(serverId)}/emojis`;

/** The file itself, cached for good: an emoji's id never points at another picture. */
export const emojiImageUrl = (emojiId: string) => `/api/emojis/${encodeURIComponent(emojiId)}`;

export function fetchServerEmojis(serverId: string): Promise<{ emojis: ServerEmoji[]; limits: EmojiLimits }> {
  return apiFetch(base(serverId));
}

/** The original file and the square picked in the crop dialog: the server cuts and encodes it. */
export async function uploadServerEmoji(serverId: string, image: Blob, name: string, crop: CropRect, onProgress?: (fraction: number) => void): Promise<ServerEmoji> {
  const { emoji } = await uploadWithProgress<{ emoji: ServerEmoji }>({
    url: `${base(serverId)}?${new URLSearchParams({ name, crop: cropParam(crop) })}`,
    file: image,
    headers: { 'Content-Type': image.type || 'application/octet-stream' },
    onProgress,
  });
  return emoji;
}

export async function renameServerEmoji(serverId: string, emojiId: string, name: string): Promise<ServerEmoji> {
  const { emoji } = await apiFetch<{ emoji: ServerEmoji }>(`${base(serverId)}/${encodeURIComponent(emojiId)}`, {
    method: 'PATCH',
    body: JSON.stringify({ name }),
  });
  return emoji;
}

export function deleteServerEmoji(serverId: string, emojiId: string): Promise<void> {
  return apiFetch(`${base(serverId)}/${encodeURIComponent(emojiId)}`, { method: 'DELETE' });
}

/** A name to start from, out of a file name: "Party Parrot.gif" → "party_parrot". */
export function suggestEmojiName(fileName: string): string {
  const stem = fileName.replace(/\.[^.]*$/, '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const name = stem.replace(/[^a-z0-9_]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 32);
  return name.length >= 2 ? name : '';
}


export function describeEmojiError(error: unknown, fallback: string): string {
  return (error instanceof ApiError && EMOJI_ERROR_TEXT[error.code]) || describeApiError(error, fallback);
}
