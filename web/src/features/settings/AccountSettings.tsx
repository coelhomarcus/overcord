import { SignOutIcon } from '@/shared/ui/icons';

import { useAuth } from '@/state/AuthContext';
import { useRoom, useRoomState } from '@/state/RoomContext';
import { Button } from '@/shared/ui/primitives/button';
import { DeleteAccountSettings } from './DeleteAccountSettings';
import { EmailSettings } from './EmailSettings';
import { UsernameSettings } from './UsernameSettings';
import { SETTINGS_ACTION_BUTTON, SettingsRow, SettingsSection, SettingsSections } from '@/shared/ui/settings-layout';

export function AccountSettings({ onOpenProfile }: { onOpenProfile: (userId: string) => void }) {
  const { activeCallConversationId } = useRoom('activeCallConversationId');
  const state = useRoomState('me');
  const { logout, user } = useAuth();
  const inCall = activeCallConversationId !== null;

  return (
    <SettingsSections>
      <SettingsSection id="account-info" title="Informações da conta">
        <UsernameSettings />
        <SettingsRow label="Nome de exibição">
          <span className="break-words text-body font-medium text-text-primary">{state.me.displayName}</span>
          <Button type="button" variant="secondary" size="lg" className={SETTINGS_ACTION_BUTTON} onClick={() => { if (state.me.userId) onOpenProfile(state.me.userId); }}>
            Editar
          </Button>
        </SettingsRow>
        <EmailSettings currentEmail={user?.email ?? null} />
      </SettingsSection>

      <SettingsSection id="session" title="Sessão">
        <SettingsRow
          label="Sair da conta"
          description={inCall ? 'Encerra a sessão neste navegador e também sai da chamada em andamento.' : 'Encerra a sessão neste navegador.'}
        >
          <Button type="button" variant="danger-outline" size="lg" className={SETTINGS_ACTION_BUTTON} onClick={logout}>
            <SignOutIcon size={18} aria-hidden />
            <span>Sair da conta</span>
          </Button>
        </SettingsRow>
      </SettingsSection>

      <SettingsSection id="delete-account" title="Excluir conta">
        <DeleteAccountSettings />
      </SettingsSection>
    </SettingsSections>
  );
}
