import { BellIcon, ChatCircleTextIcon, DownloadSimpleIcon, GameControllerIcon, IdentificationCardIcon, KeyIcon, LockIcon, MicrophoneIcon, PaintBrushIcon, PlugsConnectedIcon, SupportIcon, type IconComponent } from '@/shared/ui/icons';

import type { SettingsTab } from '@/shared/lib/routes';

export interface SettingsCategory {
  id: SettingsTab;
  label: string;
  icon: IconComponent;
}

export interface SettingsGroup {
  label: string;
  categories: SettingsCategory[];
}

// One catalog feeds the desktop sidebar and the compact index, so the two can't
// drift apart. Ids are the public URLs (/settings/:id): labels can change,
// ids can't (a retired id goes to LEGACY_SETTINGS_TABS).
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
    label: 'Exibição',
    categories: [
      { id: 'appearance', label: 'Aparência', icon: PaintBrushIcon },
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
    label: 'Ajuda',
    categories: [
      { id: 'downloads', label: 'Instalar o app', icon: DownloadSimpleIcon },
      { id: 'support', label: 'Suporte', icon: SupportIcon },
    ],
  },
];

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
