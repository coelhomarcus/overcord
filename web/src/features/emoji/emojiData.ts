import { useEffect, useSyncExternalStore } from 'react';
import { currentLocale, useLocale } from '@/shared/lib/locale';

// Built from emojibase-data by web/scripts/buildEmojiData.mjs and served by
// us under public/emoji-data, never by a CDN. Each language is ~60 KB gzipped,
// fetched the first time something needs it: the picker opening, or ":" plus
// two letters in the composer.

export interface EmojiEntry {
  emoji: string;
  label: string;
  /** emojibase's group number (see EMOJI_CATEGORIES) */
  group: number;
  /** English, Discord-style, the first one being what we show */
  shortcodes: string[];
  tags: string[];
  /** the five single-tone variants, light to dark */
  skins?: string[];
}

export interface EmojiData {
  emojis: EmojiEntry[];
  byShortcode: Map<string, EmojiEntry>;
  /** every variant (skin tones included) to its base entry */
  byEmoji: Map<string, EmojiEntry>;
}

type RawEntry = [string, string, number, string[], string[], string[]?];

export function buildEmojiData(raw: RawEntry[]): EmojiData {
  const emojis: EmojiEntry[] = [];
  const byShortcode = new Map<string, EmojiEntry>();
  const byEmoji = new Map<string, EmojiEntry>();
  for (const [emoji, label, group, shortcodes, tags, skins] of raw) {
    const entry: EmojiEntry = { emoji, label, group, shortcodes, tags, skins };
    emojis.push(entry);
    for (const code of shortcodes) if (!byShortcode.has(code)) byShortcode.set(code, entry);
    byEmoji.set(emoji, entry);
    // an emoji with its VS16 dropped is still the same emoji
    byEmoji.set(emoji.replace(/️/g, ''), entry);
    for (const skin of skins ?? []) byEmoji.set(skin, entry);
  }
  return { emojis, byShortcode, byEmoji };
}

type DatasetLanguage = 'en' | 'pt';
const datasetLanguage = (locale: string): DatasetLanguage => locale === 'pt-BR' ? 'pt' : 'en';
const pending = new Map<DatasetLanguage, Promise<EmojiData>>();
const loaded = new Map<DatasetLanguage, EmojiData>();
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

function loadEmojiData(language: DatasetLanguage): void {
  if (loaded.has(language) || pending.has(language)) return;
  const request = fetch(`/emoji-data/${language}/emojis.json?v=${__EMOJI_DATA_VERSION__}`)
    .then((res) => {
      if (!res.ok) throw new Error(`emoji data ${res.status}`);
      return res.json() as Promise<{ emojis: RawEntry[] }>;
    })
    .then(({ emojis }) => {
      const data = buildEmojiData(emojis);
      loaded.set(language, data);
      for (const listener of listeners) listener();
      return data;
    });
  pending.set(language, request);
  // A failed fetch is forgotten, so the next use tries again.
  void request.finally(() => { pending.delete(language); }).catch(() => {});
}

/** The active language's dataset, once requested and loaded. */
export function useEmojiData(enabled = true): EmojiData | null {
  const language = datasetLanguage(useLocale());
  useEffect(() => {
    if (enabled) loadEmojiData(language);
  }, [enabled, language]);
  return useSyncExternalStore(subscribe, () => loaded.get(language) ?? null);
}

/** For tests: start from a dataset without fetching. */
export function primeEmojiData(data: EmojiData): void {
  loaded.set(datasetLanguage(currentLocale()), data);
  for (const listener of listeners) listener();
}
