import type { en } from '@/shared/i18n/locales/en';
import type { SettingsTab } from '@/shared/lib/routes';

type SearchKey = keyof typeof en.settingsSearch extends infer Key ? Key extends `${infer Entry}Title` ? Entry : never : never;

export interface SearchEntry {
  categoryId: SettingsTab;
  /** Matches a `<SettingsSection id="...">` — the destination becomes
   * `/settings/:categoryId#:sectionId`. Without one the result opens the
   * tab at its top. */
  sectionId?: string;
  key: SearchKey;
}

// One entry per SettingsSection that exists today (grep '<SettingsSection id='
// across features/settings/*.tsx to keep this honest) — curated, not
// generated, since the sections live scattered across several files.
export const SETTINGS_SEARCH_INDEX: SearchEntry[] = [
  { categoryId: 'account', sectionId: 'account-info', key: 'accountInfo' },
  { categoryId: 'account', sectionId: 'account-info', key: 'accountEmail' },
  { categoryId: 'account', sectionId: 'session', key: 'session' },
  { categoryId: 'account', sectionId: 'delete-account', key: 'deleteAccount' },
  { categoryId: 'security', sectionId: 'password', key: 'password' },
  { categoryId: 'security', sectionId: 'authenticator', key: 'authenticator' },
  { categoryId: 'security', sectionId: 'two-factor', key: 'twoFactor' },
  { categoryId: 'security', sectionId: 'login-alerts', key: 'loginAlerts' },
  { categoryId: 'security', sectionId: 'sessions', key: 'sessions' },
  { categoryId: 'privacy', sectionId: 'presence', key: 'presence' },
  { categoryId: 'privacy', sectionId: 'blocked', key: 'blocked' },
  { categoryId: 'privacy', sectionId: 'data-export', key: 'dataExport' },
  { categoryId: 'appearance', sectionId: 'language', key: 'language' },
  { categoryId: 'appearance', sectionId: 'theme', key: 'theme' },
  { categoryId: 'appearance', sectionId: 'density', key: 'density' },
  { categoryId: 'appearance', sectionId: 'typography', key: 'typography' },
  { categoryId: 'appearance', sectionId: 'time-format', key: 'timeFormat' },
  { categoryId: 'av', sectionId: 'voice', key: 'voice' },
  { categoryId: 'av', sectionId: 'input-profile', key: 'inputProfile' },
  { categoryId: 'av', sectionId: 'video', key: 'video' },
  { categoryId: 'av', sectionId: 'calls', key: 'calls' },
  { categoryId: 'chat', sectionId: 'uploads', key: 'uploads' },
  { categoryId: 'notifications', sectionId: 'overview', key: 'notifications' },
  { categoryId: 'notifications', sectionId: 'sounds', key: 'sounds' },
  { categoryId: 'support', sectionId: 'support-tickets', key: 'support' },
];
