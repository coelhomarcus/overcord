import { useEffect, useState } from 'react';
import { fetchPushShowContent, updatePushShowContent } from '@/features/notifications/pushPreferences';
import { useRoom } from '@/state/RoomContext';
import { isPushSubscriptionActive, notificationPermissionState } from '@/shared/notifications';
import type { NotificationPermissionState } from '@/shared/notifications';
import { disablePush, enablePush, preparePush, pushSupported, type PushSetup } from '@/shared/pushNotifications';
import { isDesktopApp } from '@/shared/desktop';
import { MicrophoneIcon } from '@/shared/ui/icons';
import { ROUTES } from '@/shared/lib/routes';
import { playSound } from '@/shared/sounds';
import type { SoundName } from '@/shared/sounds';
import { setSoundPreference, useSoundPreferences } from '@/shared/soundPreferences';
import type { SoundPreferences } from '@/shared/soundPreferences';
import { Slider } from '@/shared/ui/primitives/slider';
import { Switch } from '@/shared/ui/primitives/switch';
import { SettingsLinkRow, SettingsNotice, SettingsRow, SettingsRowList, SettingsSection, SettingsSections, SettingsSubheading } from '@/shared/ui/settings-layout';

const NOTIFICATIONS_STATUS = {
  default: 'Permissão necessária. O navegador vai perguntar quando você ativar.',
  denied: 'Bloqueadas no navegador. Permita o acesso nas configurações do navegador pra este site.',
  unsupported: 'Não disponíveis neste navegador.',
} as const;

const NOTIFICATIONS_SOUNDS = {
  message: {
    label: 'Nova mensagem',
  },
  mention: {
    label: 'Menção a você',
  },
  call: {
    label: 'Sons da chamada',
    description: 'Mutar e desmutar, ensurdecer, alguém entrando ou saindo, câmera e tela.',
  },
  muteAll: {
    label: 'Desativar todos os sons de notificação',
    description: 'Silencia todos os sons acima. As suas escolhas ficam salvas e voltam quando você desativar isso.',
  },
} as const;

/** Each switchable group of sounds, and the one its preview plays. */
const SOUND_ROWS: { key: Exclude<keyof SoundPreferences, 'muteAll'>; preview: SoundName; described?: boolean }[] = [
  { key: 'message', preview: 'newMessage' },
  { key: 'mention', preview: 'mention' },
  { key: 'call', preview: 'incomingUser', described: true },
];

export function NotificationsSettings() {
  const { notifyVolume, setNotifyVolume, notificationsEnabled, setNotificationsEnabled } = useRoom('notifyVolume', 'setNotifyVolume', 'notificationsEnabled', 'setNotificationsEnabled');
  const [notificationsError, setNotificationsError] = useState<string | null>(null);
  const [permission, setPermission] = useState<NotificationPermissionState>(() => notificationPermissionState());
  const [setup, setSetup] = useState<PushSetup | null>(null);
  const [preparing, setPreparing] = useState(true);
  const [active, setActive] = useState(isPushSubscriptionActive);
  const [busy, setBusy] = useState(false);
  const sounds = useSoundPreferences();
  // null until the account's value arrives, so the switch never flashes the wrong state
  const [showContent, setShowContent] = useState<boolean | null>(null);
  // The desktop app has no push service: it notifies from the page while it
  // runs, so the browser's permission and the preference are all there is
  const pageOnly = isDesktopApp();

  useEffect(() => {
    let current = true;
    void preparePush().then((prepared) => {
      if (!current) return;
      setSetup(prepared);
    }).catch(() => { if (current) setSetup(null); }).finally(() => { if (current) setPreparing(false); });
    return () => { current = false; };
  }, []);

  useEffect(() => {
    let current = true;
    void fetchPushShowContent().then((preference) => { if (current) setShowContent(preference.showContent); }).catch(() => {});
    return () => { current = false; };
  }, []);

  async function handleToggleShowContent(next: boolean) {
    const previous = showContent;
    setShowContent(next);
    setNotificationsError(null);
    try {
      await updatePushShowContent(next);
    } catch {
      setShowContent(previous);
      setNotificationsError('Não foi possível salvar essa opção. Tente novamente.');
    }
  }

  // The browser permission can change behind the app's back — revoked from
  // the browser's own settings, for instance — so a value read once at
  // mount would go stale. Re-read whenever the tab becomes visible/focused
  // again instead of trusting that first snapshot forever.
  useEffect(() => {
    function reevaluate() { setPermission(notificationPermissionState()); }
    window.addEventListener('focus', reevaluate);
    window.addEventListener('overcord-push-changed', reevaluate);
    document.addEventListener('visibilitychange', reevaluate);
    return () => {
      window.removeEventListener('focus', reevaluate);
      window.removeEventListener('overcord-push-changed', reevaluate);
      document.removeEventListener('visibilitychange', reevaluate);
    };
  }, []);

  useEffect(() => {
    const update = () => setActive(isPushSubscriptionActive());
    window.addEventListener('overcord-push-changed', update);
    return () => window.removeEventListener('overcord-push-changed', update);
  }, []);

  function handleVolumeChange(value: number | readonly number[]) {
    const v = Array.isArray(value) ? (value[0] ?? 0) : (value as number);
    setNotifyVolume(v / 100);
  }

  async function handleToggleNotifications(checked: boolean) {
    if (busy) return;
    if (!checked) {
      setBusy(true);
      setNotificationsError(null);
      try { await disablePush(); } catch { /* unsubscribe still invalidates the local endpoint */ }
      setNotificationsEnabled(false);
      setActive(false);
      setBusy(false);
      return;
    }
    if (permission === 'denied') {
      setNotificationsError('Notificações bloqueadas. Permita o acesso nas configurações do navegador para habilitar.');
      return;
    }
    if (pageOnly) {
      const granted = permission === 'granted' || await Notification.requestPermission() === 'granted';
      setPermission(notificationPermissionState());
      if (!granted) {
        setNotificationsError('Notificações bloqueadas. Permita o acesso nas configurações do navegador para habilitar.');
        return;
      }
      setNotificationsError(null);
      setNotificationsEnabled(true);
      return;
    }
    if (!setup) {
      setNotificationsError('Notificações push indisponíveis. Verifique a instalação do app e a configuração do servidor.');
      return;
    }
    setBusy(true);
    try {
      await enablePush(setup);
      setPermission(notificationPermissionState());
      setNotificationsError(null);
      setNotificationsEnabled(true);
      setActive(true);
    } catch {
      setPermission(notificationPermissionState());
      setNotificationsError('Não foi possível ativar as notificações. Confira a permissão do app e tente novamente.');
    } finally {
      setBusy(false);
    }
  }

  const percent = Math.round(notifyVolume * 100);
  // The preference alone is never enough to claim notifications are really
  // on — without the browser's permission they plainly aren't, whatever
  // was saved. The preference itself is left untouched so it can resume on
  // its own the moment permission is granted again.
  const effectivelyOn = notificationsEnabled && permission === 'granted' && (pageOnly || active);
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);

  // One notice at most, chosen from what is already known on the first paint;
  // "push unavailable" only once the check is done, and nothing is shown while
  // it runs (the switch is just disabled), so the page never grows and shrinks.
  const notice = permission === 'denied' || permission === 'unsupported'
    ? NOTIFICATIONS_STATUS[permission]
    : isIOS && !pushSupported()
      ? 'No iPhone, adicione o Overcord à Tela de Início, abra pelo ícone e volte aqui para ativar as notificações.'
      : !preparing && !setup && pushSupported()
        ? 'Push indisponível: confira a configuração do servidor.'
        : null;
  const hint = permission === 'default' ? 'Permissão necessária. O navegador vai perguntar quando você ativar.' : null;

  return (
    <SettingsSections>
      <SettingsSection id="overview" title="Visão geral">
        {notice && <SettingsNotice>{notice}</SettingsNotice>}
        <SettingsRow
          label="Ativar notificações na área de trabalho"
          description={hint ? <>{pageOnly ? 'Mensagens e menções enquanto o Overcord estiver aberto, mesmo com a janela fechada.' : 'Mensagens, menções, solicitações de amizade e convites, mesmo com o app fechado.'} {hint}</> : (pageOnly ? 'Mensagens e menções enquanto o Overcord estiver aberto, mesmo com a janela fechada.' : 'Mensagens, menções, solicitações de amizade e convites, mesmo com o app fechado.')}
        >
          <Switch size="lg" checked={effectivelyOn} disabled={preparing || busy} onCheckedChange={(v) => void handleToggleNotifications(v)} aria-label="Ativar notificações na área de trabalho" />
        </SettingsRow>
        {/* the server applies it to push only; the desktop app's notifications come from the page */}
        {!pageOnly && (
          <SettingsRow label="Mostrar o texto das mensagens" description="Desative para as notificações mostrarem só quem escreveu e onde, sem o conteúdo da mensagem.">
            <Switch size="lg" checked={showContent ?? true} disabled={showContent === null} onCheckedChange={(v) => void handleToggleShowContent(v)} aria-label="Mostrar o texto das mensagens" />
          </SettingsRow>
        )}
        {notificationsError && <p role="alert" className="text-label text-red-text">{notificationsError}</p>}
      </SettingsSection>

      <SettingsSection id="sounds" title="Sons">
        <div className="flex flex-col gap-4">
          <SettingsRow label="Volume das notificações" description="Fica salvo só neste dispositivo.">
            <span className="text-label tabular-nums text-text-muted">{percent === 0 ? 'Mudo' : `${percent}%`}</span>
          </SettingsRow>
          <Slider aria-label="Volume das notificações" value={[percent]} onValueChange={handleVolumeChange} min={0} max={100} />
        </div>

        <SettingsRowList>
          {SOUND_ROWS.map(({ key, preview, described }) => {
            const label = NOTIFICATIONS_SOUNDS[key].label;
            return (
              <SettingsRow
                key={key}
                label={label}
                disabled={sounds.muteAll}
                description={(
                  <>
                    {described && <span className="block">Mutar e desmutar, ensurdecer, alguém entrando ou saindo, câmera e tela.</span>}
                    <button type="button" onClick={() => playSound(preview, { force: true })} className="relative touch-target rounded-sm font-medium text-accent-text focus-ring hover:underline">
                      Prévia do som
                    </button>
                  </>
                )}
              >
                <Switch size="lg" checked={sounds[key]} disabled={sounds.muteAll} onCheckedChange={(value) => setSoundPreference(key, value)} aria-label={label} />
              </SettingsRow>
            );
          })}
          <SettingsRow label="Desativar todos os sons de notificação" description="Silencia todos os sons acima. As suas escolhas ficam salvas e voltam quando você desativar isso.">
            <Switch size="lg" checked={sounds.muteAll} onCheckedChange={(value) => setSoundPreference('muteAll', value)} aria-label="Desativar todos os sons de notificação" />
          </SettingsRow>
        </SettingsRowList>

        <div className="flex flex-col gap-4">
          <SettingsSubheading muted>Configurações relacionadas</SettingsSubheading>
          <SettingsLinkRow
            to={ROUTES.settingsTab('av')}
            icon={<MicrophoneIcon size={24} weight="fill" />}
            label="Voz e vídeo"
            description="Microfone, alto-falante, câmera e o processamento da sua voz."
          />
        </div>
      </SettingsSection>

    </SettingsSections>
  );
}
