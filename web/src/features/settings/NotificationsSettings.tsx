import { i18n as uiI18n } from '@/shared/i18n';
import { useTranslation } from 'react-i18next';
import { useEffect, useState } from 'react';
import { useRoom } from '@/state/RoomContext';
import { notificationPermissionState } from '@/shared/notifications';
import type { NotificationPermissionState } from '@/shared/notifications';
import { MicrophoneIcon } from '@/shared/ui/icons';
import { ROUTES } from '@/shared/lib/routes';
import { playSound } from '@/shared/sounds';
import type { SoundName } from '@/shared/sounds';
import { setSoundPreference, useSoundPreferences } from '@/shared/soundPreferences';
import type { SoundPreferences } from '@/shared/soundPreferences';
import { Slider } from '@/shared/ui/primitives/slider';
import { Switch } from '@/shared/ui/primitives/switch';
import { SettingsLinkRow, SettingsNotice, SettingsRow, SettingsRowList, SettingsSection, SettingsSections, SettingsSubheading } from '@/shared/ui/settings-layout';

function getNotificationsStatus(translate = uiI18n.getFixedT(null, 'settingsUi')) {
  return {
    default: translate('optionPermissionRequiredTheBrowserWillAskWhenYouActivate'),
    denied: translate('optionBlockedInTheBrowserAllowAccessInTheBrowserSettingsFor'),
    unsupported: translate('optionNotAvailableInThisBrowser'),
  } as const;
}

function getNotificationsSounds(translate = uiI18n.getFixedT(null, 'settingsUi')) {
  return {
    message: {
      label: translate('optionNewMessage'),
    },
    mention: {
      label: translate('optionMentionToYou'),
    },
    call: {
      label: translate('optionCallSounds'),
      description: translate('optionMutatingAndMutingDeafeningSomeoneComingInOrGoingOutCamera'),
    },
    muteAll: {
      label: translate('optionDisableAllNotificationSounds'),
      description: translate('optionItSilencesAllTheSoundsAboveYourChoicesAreSavedAnd'),
    },
  } as const;
}

/** Each switchable group of sounds, and the one its preview plays. */
const SOUND_ROWS: { key: Exclude<keyof SoundPreferences, 'muteAll'>; preview: SoundName; described?: boolean }[] = [
  { key: 'message', preview: 'newMessage' },
  { key: 'mention', preview: 'mention' },
  { key: 'call', preview: 'incomingUser', described: true },
];

export function NotificationsSettings() {
  const { t: translateUi } = useTranslation('settingsUi');
  const { notifyVolume, setNotifyVolume, notificationsEnabled, setNotificationsEnabled } = useRoom('notifyVolume', 'setNotifyVolume', 'notificationsEnabled', 'setNotificationsEnabled');
  const [notificationsError, setNotificationsError] = useState<string | null>(null);
  const [permission, setPermission] = useState<NotificationPermissionState>(() => notificationPermissionState());
  const [busy, setBusy] = useState(false);
  const sounds = useSoundPreferences();

  // The browser permission can change behind the app's back — revoked from
  // the browser's own settings, for instance — so a value read once at
  // mount would go stale. Re-read whenever the tab becomes visible/focused
  // again instead of trusting that first snapshot forever.
  useEffect(() => {
    function reevaluate() { setPermission(notificationPermissionState()); }
    window.addEventListener('focus', reevaluate);
    document.addEventListener('visibilitychange', reevaluate);
    return () => {
      window.removeEventListener('focus', reevaluate);
      document.removeEventListener('visibilitychange', reevaluate);
    };
  }, []);

  function handleVolumeChange(value: number | readonly number[]) {
    const v = Array.isArray(value) ? (value[0] ?? 0) : (value as number);
    setNotifyVolume(v / 100);
  }

  async function handleToggleNotifications(checked: boolean) {
    if (busy) return;
    setNotificationsError(null);
    if (!checked) {
      setNotificationsEnabled(false);
      return;
    }
    if (permission === 'unsupported') return;
    if (permission === 'denied') {
      setNotificationsError(translateUi('blockedNotificationsAllowAccessInBrowserSettingsToEnable'));
      return;
    }
    setBusy(true);
    try {
      // the browser asks only from a user gesture, which this toggle is
      const granted = permission === 'granted' || await Notification.requestPermission() === 'granted';
      setPermission(notificationPermissionState());
      if (granted) setNotificationsEnabled(true);
      else setNotificationsError(translateUi('couldNotActivateNotificationsCheckThePermissionOfTheAppAnd'));
    } catch {
      setPermission(notificationPermissionState());
      setNotificationsError(translateUi('couldNotActivateNotificationsCheckThePermissionOfTheAppAnd'));
    } finally {
      setBusy(false);
    }
  }

  const percent = Math.round(notifyVolume * 100);
  // The preference alone is never enough to claim notifications are really
  // on — without the browser's permission they plainly aren't, whatever
  // was saved. The preference itself is left untouched so it can resume on
  // its own the moment permission is granted again.
  const effectivelyOn = notificationsEnabled && permission === 'granted';

  const notice = permission === 'denied' || permission === 'unsupported' ? getNotificationsStatus(translateUi)[permission] : null;
  const hint = permission === 'default' ? translateUi('permissionRequiredTheBrowserWillAskWhenYouActivate') : null;

  return (
    <SettingsSections>
      <SettingsSection id="overview" title={translateUi('overview')}>
        {notice && <SettingsNotice>{notice}</SettingsNotice>}
        <SettingsRow
          label={translateUi('enableNotificationsOnDesktop')}
          description={<>{translateUi('messagesMentionsFriendRequestsAndInvitationsWhileOvercordIsOpen')} {hint}</>}
        >
          <Switch size="lg" checked={effectivelyOn} disabled={busy || permission === 'unsupported'} onCheckedChange={(v) => void handleToggleNotifications(v)} aria-label={translateUi('enableNotificationsOnDesktop')} />
        </SettingsRow>
        {notificationsError && <p role="alert" className="text-label text-red-text">{notificationsError}</p>}
      </SettingsSection>

      <SettingsSection id="sounds" title={translateUi('sounds')}>
        <div className="flex flex-col gap-4">
          <SettingsRow label={translateUi('volumeOfNotifications')} description={translateUi('youReSafeOnlyOnThisDevice')}>
            <span className="text-label tabular-nums text-text-muted">{percent === 0 ? 'Mudo' : `${percent}%`}</span>
          </SettingsRow>
          <Slider aria-label={translateUi('volumeOfNotifications')} value={[percent]} onValueChange={handleVolumeChange} min={0} max={100} />
        </div>

        <SettingsRowList>
          {SOUND_ROWS.map(({ key, preview, described }) => {
            const label = getNotificationsSounds(translateUi)[key].label;
            return (
              <SettingsRow
                key={key}
                label={label}
                disabled={sounds.muteAll}
                description={(
                  <>
                    {described && <span className="block">{translateUi('mutatingAndMutingDeafeningSomeoneComingInOrGoingOutCamera')}</span>}
                    <button type="button" onClick={() => playSound(preview, { force: true })} className="relative touch-target rounded-sm font-medium text-accent-text focus-ring hover:underline">
                      {translateUi('previaOfSound')}
                    </button>
                  </>
                )}
              >
                <Switch size="lg" checked={sounds[key]} disabled={sounds.muteAll} onCheckedChange={(value) => setSoundPreference(key, value)} aria-label={label} />
              </SettingsRow>
            );
          })}
          <SettingsRow label={translateUi('disableAllNotificationSounds')} description={translateUi('itSilencesAllTheSoundsAboveYourChoicesAreSavedAnd')}>
            <Switch size="lg" checked={sounds.muteAll} onCheckedChange={(value) => setSoundPreference('muteAll', value)} aria-label={translateUi('disableAllNotificationSounds')} />
          </SettingsRow>
        </SettingsRowList>

        <div className="flex flex-col gap-4">
          <SettingsSubheading muted>{translateUi('relatedSettings')}</SettingsSubheading>
          <SettingsLinkRow
            to={ROUTES.settingsTab('av')}
            icon={<MicrophoneIcon size={24} weight="fill" />}
            label={translateUi('voiceAndVideo')}
            description={translateUi('microphoneSpeakerCameraAndVoiceProcessing')}
          />
        </div>
      </SettingsSection>

    </SettingsSections>
  );
}
