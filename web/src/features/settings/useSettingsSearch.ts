import { useMemo, useState } from 'react';
import { findCategory } from './settingsCatalog';
import { SETTINGS_SEARCH_INDEX } from './settingsSearchIndex';
import type { SearchEntry } from './settingsSearchIndex';

/** Normalize accents and case so queries match the labels. */
export function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}

export interface SettingsSearchResult {
  entry: SearchEntry;
  title: string;
  categoryLabel: string;
}

export function useSettingsSearch() {
  const [query, setQuery] = useState('');
  const results = useMemo((): SettingsSearchResult[] => {
    const q = normalizeSearchText(query);
    if (!q) return [];
    return SETTINGS_SEARCH_INDEX
      .map((entry) => ({ entry, title: entry.title, categoryLabel: findCategory(entry.categoryId).label }))
      .filter(({ entry, categoryLabel }) => normalizeSearchText([entry.title, categoryLabel, entry.keywords].join(' ')).includes(q));
  }, [query]);

  return { query, setQuery, results };
}
