import { BellIcon, ChatCircleTextIcon, DesktopIcon, DownloadSimpleIcon, GameControllerIcon, IdentificationCardIcon, KeyIcon, LockIcon, MicrophoneIcon, PaintBrushIcon, PlugsConnectedIcon, TranslateIcon, type IconComponent } from '@/shared/ui/icons';

import type { SettingsTab } from '@/shared/lib/routes';

export interface SettingsCategory {
  id: SettingsTab;
  label: string;
  icon: IconComponent;
  /** only inside the desktop app, which has settings of its own */
  desktopOnly?: boolean;
}

export interface SettingsGroup {
  label: string;
  categories: SettingsCategory[];
}

// One catalog feeds the desktop sidebar and the compact index, so the two can't
// drift apart. Ids are the public URLs (/settings/:id): labels can change,
// ids can't (a retired id goes to LEGACY_SETTINGS_TABS), which is why the time
// format page still answers at /settings/language.
export const SETTINGS_GROUPS: SettingsGroup[] = [
  {
    label: 'Conta',
    categories: [
      { id: 'account', label: 'Minha conta', icon: IdentificationCardIcon },
      { id: 'security', label: 'Segurança', icon: KeyIcon },
      { id: 'privacy', label: 'Dados e privacidade', icon: LockIcon },
    ],
  },
  {
    label: 'Perfil e social',
    categories: [
      { id: 'connections', label: 'Conexões', icon: PlugsConnectedIcon },
      { id: 'activity', label: 'Atividade', icon: GameControllerIcon },
    ],
  },
  {
    label: 'Aparência e hora',
    categories: [
      { id: 'appearance', label: 'Aparência', icon: PaintBrushIcon },
      { id: 'language', label: 'Formato de tempo', icon: TranslateIcon },
    ],
  },
  {
    label: 'Voz, vídeo e chat',
    categories: [
      { id: 'av', label: 'Voz e vídeo', icon: MicrophoneIcon },
      { id: 'chat', label: 'Chat', icon: ChatCircleTextIcon },
      { id: 'notifications', label: 'Notificações', icon: BellIcon },
    ],
  },
  {
    label: 'Aplicativo',
    categories: [
      { id: 'desktop', label: 'Aplicativo', icon: DesktopIcon, desktopOnly: true },
      { id: 'downloads', label: 'Baixar o app', icon: DownloadSimpleIcon },
    ],
  },
];

/** Whether this page may show a category: desktop-only pages need the desktop app. */
export function categoryVisible(category: Pick<SettingsCategory, 'desktopOnly'>, isDesktop: boolean): boolean {
  return isDesktop || !category.desktopOnly;
}

/** The groups this account may see here. */
export function visibleGroups(isDesktop: boolean): SettingsGroup[] {
  return SETTINGS_GROUPS
    .map((group) => ({ ...group, categories: group.categories.filter((category) => categoryVisible(category, isDesktop)) }))
    .filter((group) => group.categories.length > 0);
}

export function findCategory(id: SettingsTab): SettingsCategory {
  for (const group of SETTINGS_GROUPS) {
    const found = group.categories.find((category) => category.id === id);
    if (found) return found;
  }
  throw new Error(`unknown settings category: ${id}`);
}

/** Carried by a link that leaves the compact index, so "back" can return to the
 * previous history entry instead of pushing the index again. */
export const FROM_INDEX_STATE = { fromIndex: true } as const;
