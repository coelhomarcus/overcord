import { useTranslation } from 'react-i18next';
import { SignOutIcon } from '@/shared/ui/icons';

import { useAuth } from '@/state/AuthContext';
import { useRoom, useRoomState } from '@/state/RoomContext';
import { Button } from '@/shared/ui/primitives/button';
import { DeleteAccountSettings } from './DeleteAccountSettings';
import { EmailSettings } from './EmailSettings';
import { UsernameSettings } from './UsernameSettings';
import { SETTINGS_ACTION_BUTTON, SettingsRow, SettingsSection, SettingsSections } from '@/shared/ui/settings-layout';

export function AccountSettings({ onOpenProfile }: { onOpenProfile: (userId: string) => void }) {
  const { t: translateUi } = useTranslation('settingsUi');
  const { activeCallConversationId } = useRoom('activeCallConversationId');
  const state = useRoomState('me');
  const { logout, user } = useAuth();
  const inCall = activeCallConversationId !== null;

  return (
    <SettingsSections>
      <SettingsSection id="account-info" title={translateUi('accountInformation')}>
        <UsernameSettings />
        <SettingsRow label={translateUi('displayName')}>
          <span className="break-words text-body font-medium text-text-primary">{state.me.displayName}</span>
          <Button type="button" variant="secondary" size="lg" className={SETTINGS_ACTION_BUTTON} onClick={() => { if (state.me.userId) onOpenProfile(state.me.userId); }}>
            {translateUi('edit')}
          </Button>
        </SettingsRow>
        <EmailSettings currentEmail={user?.email ?? null} />
      </SettingsSection>

      <SettingsSection id="session" title={translateUi('session')}>
        <SettingsRow
          label={translateUi('quitAccount')}
          description={inCall ? translateUi('closeTheSessionInThisBrowserAndAlsoExitTheOngoing') : translateUi('closeTheSessionInThisBrowser')}
        >
          <Button type="button" variant="danger-outline" size="lg" className={SETTINGS_ACTION_BUTTON} onClick={logout}>
            <SignOutIcon size={18} aria-hidden />
            <span>{translateUi('quitAccount')}</span>
          </Button>
        </SettingsRow>
      </SettingsSection>

      <SettingsSection id="delete-account" title={translateUi('deleteAccount')}>
        <DeleteAccountSettings />
      </SettingsSection>
    </SettingsSections>
  );
}
