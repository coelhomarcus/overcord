import { describe, expect, it } from 'vitest';
import { SETTINGS_GROUPS } from '@/features/settings/settingsCatalog';

describe('settings catalog', () => {
  it('gives every category its own icon, so the sidebar items can be told apart', () => {
    const icons = SETTINGS_GROUPS.flatMap((group) => group.categories.map((category) => category.icon));
    expect(new Set(icons).size).toBe(icons.length);
  });

  it('opens with the account: the profile is edited in your own profile modal, not here', () => {
    const ids = SETTINGS_GROUPS.flatMap((group) => group.categories.map((category) => category.id));
    expect(ids[0]).toBe('account');
    expect(ids).not.toContain('profile');
  });

  it('groups the categories by what they are about, in a fixed order', () => {
    const groups = SETTINGS_GROUPS.map((group) => ({
      heading: group.label,
      ids: group.categories.map((category) => category.id),
    }));
    expect(groups).toEqual([
      { heading: 'Conta', ids: ['account', 'security', 'privacy'] },
      { heading: 'Exibição', ids: ['appearance'] },
      { heading: 'Voz, vídeo e chat', ids: ['av', 'chat', 'notifications'] },
      { heading: 'Ajuda', ids: ['downloads', 'support'] },
    ]);
  });

  it('lists every supported category', () => {
    const ids = SETTINGS_GROUPS.flatMap((group) => group.categories.map((category) => category.id));
    expect([...ids].sort()).toEqual(['account', 'av', 'chat', 'downloads', 'notifications', 'privacy', 'security', 'appearance', 'support'].sort());
  });
});
