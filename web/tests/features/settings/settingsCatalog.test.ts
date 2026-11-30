import { describe, expect, it } from 'vitest';
import { SETTINGS_GROUPS, visibleGroups } from '@/features/settings/settingsCatalog';

describe('settings catalog', () => {
  it('gives every category its own icon, so the sidebar items can be told apart', () => {
    const icons = SETTINGS_GROUPS.flatMap((group) => group.categories.map((category) => category.icon));
    expect(new Set(icons).size).toBe(icons.length);
  });

  it('opens with the account: the profile is edited in your own profile modal, not here', () => {
    const ids = visibleGroups(false).flatMap((group) => group.categories.map((category) => category.id));
    expect(ids[0]).toBe('account');
    expect(ids).not.toContain('profile');
  });

  it('lists the app\'s own settings only inside the desktop app', () => {
    const ids = (isDesktop: boolean) => visibleGroups(isDesktop).flatMap((group) => group.categories.map((category) => category.id));
    expect(ids(false)).not.toContain('desktop');
    expect(ids(true)).toContain('desktop');
  });

  it('groups the categories by what they are about, in a fixed order', () => {
    const groups = (isDesktop: boolean) => visibleGroups(isDesktop).map((group) => ({
      heading: group.label,
      ids: group.categories.map((category) => category.id),
    }));
    expect(groups(true)).toEqual([
      { heading: 'Conta', ids: ['account', 'security', 'privacy'] },
      { heading: 'Perfil e social', ids: ['connections', 'activity'] },
      { heading: 'Exibição', ids: ['appearance'] },
      { heading: 'Voz, vídeo e chat', ids: ['av', 'chat', 'notifications'] },
      { heading: 'Aplicativo', ids: ['desktop', 'downloads'] },
      { heading: 'Ajuda', ids: ['support'] },
    ]);
  });

  it('keeps only downloads in the app group on the web', () => {
    expect(visibleGroups(false).find((group) => group.label === 'Aplicativo')?.categories.map((category) => category.id)).toEqual(['downloads']);
  });

  it('keeps every public category id, so old links still open the same page', () => {
    const ids = SETTINGS_GROUPS.flatMap((group) => group.categories.map((category) => category.id));
    expect([...ids].sort()).toEqual(['account', 'activity', 'av', 'chat', 'connections', 'desktop', 'downloads', 'notifications', 'privacy', 'security', 'appearance', 'support'].sort());
  });
});
