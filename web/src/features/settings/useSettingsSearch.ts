import { useTranslation } from 'react-i18next';
import { useMemo, useState } from 'react';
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
  const { t } = useTranslation('settingsSearch');
  const { t: setting } = useTranslation('settings');
  const [query, setQuery] = useState('');
  const results = useMemo((): SettingsSearchResult[] => {
    const q = normalizeSearchText(query);
    if (!q) return [];
    return SETTINGS_SEARCH_INDEX
      .map((entry) => ({ entry, title: t(`${entry.key}Title`), categoryLabel: setting(entry.categoryId) }))
      .filter(({ entry, title, categoryLabel }) => normalizeSearchText([title, categoryLabel, t(`${entry.key}Keywords`)].join(' ')).includes(q));
  }, [query, setting, t]);

  return { query, setQuery, results };
}
