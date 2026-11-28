import { useCallback, useEffect, useState } from 'react';

import { fetchSecurityStatus, fetchSessions } from '@/shared/api/api';
import type { AccountSession, SecurityStatus } from '@/shared/api/api';
import { Skeleton, SkeletonGroup } from '@/shared/ui/primitives/skeleton';
import { SettingsSection, SettingsSections } from '@/shared/ui/settings-layout';
import { LoadError } from './LoadError';
import { LoginAlertSettings } from './LoginAlertSettings';
import { PasswordSettings } from './PasswordSettings';
import { SessionsSettings } from './SessionsSettings';
import { AuthenticatorSettings } from './AuthenticatorSettings';
import { TwoFactorSettings } from './TwoFactorSettings';
import { plural } from '@/shared/lib/plural';

type Load<T> = { status: 'loading' } | { status: 'error' } | { status: 'ready'; value: T };

/** The account's own security: its password, two-step login (an authenticator app or the email) and the browsers
 * signed in to it. */
export function SecuritySettings() {
  const [security, setSecurity] = useState<Load<SecurityStatus>>({ status: 'loading' });
  const [sessions, setSessions] = useState<Load<AccountSession[]>>({ status: 'loading' });

  const loadSecurity = useCallback(() => {
    fetchSecurityStatus()
      .then((value) => setSecurity({ status: 'ready', value }))
      .catch(() => setSecurity({ status: 'error' }));
  }, []);
  const loadSessions = useCallback(() => {
    fetchSessions()
      .then(({ sessions: value }) => setSessions({ status: 'ready', value }))
      .catch(() => setSessions({ status: 'error' }));
  }, []);

  useEffect(() => { loadSecurity(); loadSessions(); }, [loadSecurity, loadSessions]);

  const idleDays = security.status === 'ready' ? security.value.sessionIdleDays : 0;

  return (
    <SettingsSections>
      <SettingsSection id="password" title="Senha">
        <PasswordSettings onChanged={loadSessions} />
      </SettingsSection>

      {(security.status !== 'ready' || security.value.authenticator) && (
        <SettingsSection id="authenticator" title="App autenticador" description="Use um app como Microsoft Authenticator ou Google Authenticator para gerar o código pedido ao entrar. É mais seguro que o código por e-mail.">
          {security.status === 'loading' && <RowsSkeleton count={1} label="Carregando…" />}
          {security.status === 'error' && <LoadError message="Não foi possível carregar." onRetry={() => { setSecurity({ status: 'loading' }); loadSecurity(); }} />}
          {security.status === 'ready' && security.value.authenticator && (
            <AuthenticatorSettings
              status={security.value.authenticator}
              onChange={(authenticator) => setSecurity({ status: 'ready', value: { ...security.value, authenticator } })}
            />
          )}
        </SettingsSection>
      )}

      <SettingsSection id="two-factor" title="Verificação em duas etapas">
        {security.status === 'loading' && <RowsSkeleton count={1} label="Carregando…" />}
        {security.status === 'error' && <LoadError message="Não foi possível carregar." onRetry={() => { setSecurity({ status: 'loading' }); loadSecurity(); }} />}
        {security.status === 'ready' && (
          <TwoFactorSettings
            status={security.value}
            onChange={(enabled) => setSecurity({ status: 'ready', value: { ...security.value, twoFactorEnabled: enabled } })}
          />
        )}
      </SettingsSection>

      <SettingsSection id="login-alerts" title="Avisos de login">
        {security.status === 'loading' && <RowsSkeleton count={1} label="Carregando…" />}
        {security.status === 'error' && <LoadError message="Não foi possível carregar." onRetry={() => { setSecurity({ status: 'loading' }); loadSecurity(); }} />}
        {security.status === 'ready' && (
          <LoginAlertSettings
            status={security.value}
            onChange={(enabled) => setSecurity({ status: 'ready', value: { ...security.value, loginAlertEnabled: enabled } })}
          />
        )}
      </SettingsSection>

      <SettingsSection
        id="sessions"
        title="Sessões ativas"
        description={idleDays > 0 ? plural(idleDays, `Os navegadores conectados à sua conta. Uma sessão sem uso por ${idleDays} dia é encerrada sozinha.`, `Os navegadores conectados à sua conta. Uma sessão sem uso por ${idleDays} dias é encerrada sozinha.`) : 'Os navegadores conectados à sua conta.'}
      >
        {sessions.status === 'loading' && <RowsSkeleton count={2} label="Carregando…" />}
        {sessions.status === 'error' && <LoadError message="Não foi possível carregar." onRetry={() => { setSessions({ status: 'loading' }); loadSessions(); }} />}
        {sessions.status === 'ready' && (
          <SessionsSettings
            sessions={sessions.value}
            onEnded={(ids) => setSessions({ status: 'ready', value: sessions.value.filter((s) => !ids.includes(s.id)) })}
          />
        )}
      </SettingsSection>
    </SettingsSections>
  );
}

function RowsSkeleton({ count, label }: { count: number; label: string }) {
  return (
    <SkeletonGroup label={label} className="flex flex-col gap-3">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex h-14 items-center gap-3">
          <Skeleton shape="circle" className="size-8" />
          <Skeleton shape="text" className="h-3.5 w-48" />
        </div>
      ))}
    </SkeletonGroup>
  );
}
