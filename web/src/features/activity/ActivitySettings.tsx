import { useState } from 'react';
import { useRoom, useRoomState } from '@/state/RoomContext';
import { ErrorBanner } from '@/shared/ErrorBanner';
import { useResource } from '@/shared/lib/resourceCache';
import { Button } from '@/shared/ui/primitives/button';
import { Switch } from '@/shared/ui/primitives/switch';
import { SettingsRow, SettingsRowList, SettingsSection, SettingsSections } from '@/shared/ui/settings-layout';
import { ActivityIcon } from './ActivityLine';
import { useUserActivity } from './activityDisplay';
import { ownActivityHistories } from './activityHistory';

const SETTINGS_KIND_LABEL = {
  playing: 'Jogo',
  using: 'App',
} as const;

/** Each listed game's or app's icon and what the server knows of it, from this account's own history
 * (the icons others see), read again as a new one is detected or the current one gets its icon. */
function useKnownActivities(wanted: boolean) {
  const { me } = useRoomState('me');
  const current = useUserActivity(me.userId);
  const token = `${current?.key ?? ''}|${current?.icon ?? ''}`;
  const { value } = useResource(ownActivityHistories, wanted ? me.userId : null, token);
  const byKey = new Map((value?.items ?? []).map((item) => [item.key, item]));
  return (key: string) => {
    const known = byKey.get(key);
    // the one running now may show its icon before the history is read again
    const icon = known?.icon ?? (current?.key === key ? current.icon : null);
    return { icon, kind: known?.kind ?? (current?.key === key ? current.kind : null), name: known?.name ?? null };
  };
}

type Section = 'sharing' | 'games';

/** Settings → Activity: share it or not, and hide single games and apps. */
export function ActivitySettings() {
  const { activitySettings, updateActivitySettings } = useRoom('activitySettings', 'updateActivitySettings');
  // shown in the section whose control failed, beside what the person just touched
  const [error, setError] = useState<{ section: Section; text: string } | null>(null);
  const knownOf = useKnownActivities(activitySettings.hidden.length > 0);

  const save = (section: Section, patch: Parameters<typeof updateActivitySettings>[0]) => {
    setError(null);
    updateActivitySettings(patch).catch((err: Error) => setError({ section, text: err.message }));
  };
  const errorIn = (section: Section) => error?.section === section && <ErrorBanner>{error.text}</ErrorBanner>;

  const row = (key: string) => {
    const { name, icon, kind } = knownOf(key);
    const label = name ?? key;
    return (
      <div key={key} className="flex items-center gap-3">
        <ActivityIcon activity={{ kind: kind ?? 'using', icon }} size={40} className="bg-fill-subtle" />
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-body font-medium text-text-primary">{label}</span>
          {kind && <span className="truncate text-caption text-text-muted">{SETTINGS_KIND_LABEL[kind]}</span>}
        </div>
        <Button type="button" size="sm" variant="outline" aria-label={`Mostrar ${label}`} onClick={() => save('games', { hidden: activitySettings.hidden.filter((item) => item !== key) })}>
          Mostrar
        </Button>
      </div>
    );
  };
  const empty = (text: string) => <p className="rounded-lg border border-border-divider px-4 py-6 text-center text-label text-text-muted">{text}</p>;
  return (
    <SettingsSections>
      <SettingsSection id="sharing" title="Compartilhamento">
        <SettingsRow label="Compartilhar minha atividade" description="Permite que atividades compartilhadas apareçam no seu perfil.">
          <Switch size="lg" checked={activitySettings.sharing} onCheckedChange={(sharing) => save('sharing', { sharing })} aria-label="Compartilhar minha atividade" />
        </SettingsRow>
        {errorIn('sharing')}
      </SettingsSection>
      <SettingsSection id="games" title="Jogos e apps ocultos" description="Atividades ocultas não aparecem no seu perfil." contentClassName="gap-5">
        {errorIn('games')}
        {activitySettings.hidden.length === 0
          ? empty('Nenhum jogo ou app oculto.')
          : <SettingsRowList>{activitySettings.hidden.map(row)}</SettingsRowList>}
      </SettingsSection>
    </SettingsSections>
  );
}
