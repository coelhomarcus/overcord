import { BellIcon, ChatCircleTextIcon, IdentificationCardIcon, KeyIcon, LockIcon, MicrophoneIcon, PaintBrushIcon, SupportIcon, type IconComponent } from '@/shared/ui/icons';

import type { SettingsTab } from '@/shared/lib/routes';

export interface SettingsCategory {
  id: SettingsTab;
  icon: IconComponent;
}

export interface SettingsGroup {
  labelKey: 'groupAccount' | 'groupDisplay' | 'groupVoice' | 'groupHelp';
  categories: SettingsCategory[];
}

// One catalog feeds the desktop sidebar and the compact index, so the two can't
// drift apart. Ids are the public URLs (/settings/:id): labels can change,
// ids can't (a retired id goes to LEGACY_SETTINGS_TABS).
export const SETTINGS_GROUPS: SettingsGroup[] = [
  {
    labelKey: 'groupAccount',
    categories: [
      { id: 'account', icon: IdentificationCardIcon },
      { id: 'security', icon: KeyIcon },
      { id: 'privacy', icon: LockIcon },
    ],
  },
  {
    labelKey: 'groupDisplay',
    categories: [
      { id: 'appearance', icon: PaintBrushIcon },
    ],
  },
  {
    labelKey: 'groupVoice',
    categories: [
      { id: 'av', icon: MicrophoneIcon },
      { id: 'chat', icon: ChatCircleTextIcon },
      { id: 'notifications', icon: BellIcon },
    ],
  },
  {
    labelKey: 'groupHelp',
    categories: [
      { id: 'support', icon: SupportIcon },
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
