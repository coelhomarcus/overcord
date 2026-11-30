import { CircleNotchIcon } from '@/shared/ui/icons';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { useAuth } from '@/state/AuthContext';
import type { LoginChallenge, PendingSignup } from '@/shared/api/api';
import { ApiError, resendLoginCode } from '@/shared/api/api';
import { ERROR_CODES } from '@/shared/api/errorCodes';
import { ErrorBanner } from '@/shared/ErrorBanner';
import { SettingsNotice } from '@/shared/ui/settings-layout';
import { describeApiError } from '@/shared/api/errorText';
import { Button } from '@/shared/ui/primitives/button';
import { AuthField } from './AuthField';
import { AuthCard, AuthHeading, AuthLink, PasswordToggle } from './AuthLayout';
import { DesktopAppPanel } from './DesktopAppPanel';
import { useDesktopAppOffer } from './useDesktopAppOffer';
import { TwoFactorStep } from './TwoFactorStep';
import { LOCALE } from '@/shared/lib/locale';

interface LoginFieldErrors {
  username?: string;
  password?: string;
}

export function LoginScreen({ onRegister, onForgotPassword, onPendingSignup }: {
  onRegister: () => void;
  onForgotPassword: () => void;
  /** the password belongs to a sign-up whose email was never confirmed */
  onPendingSignup: (signup: PendingSignup) => void;
}) {
  const { login, completeLogin, checkSignup, accountNotice } = useAuth();
  const offer = useDesktopAppOffer();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<LoginFieldErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [challenge, setChallenge] = useState<LoginChallenge | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (pending) return;
    const missing: LoginFieldErrors = {
      username: username.trim() ? undefined : 'Este campo é obrigatório.',
      password: password ? undefined : 'Este campo é obrigatório.',
    };
    setFieldErrors(missing);
    setError(null);
    if (missing.username || missing.password) return;
    setPending(true);
    try {
      const next = await login(username, password);
      if (next) setChallenge(next);
    } catch (err) {
      // the answer set this browser's sign-up cookie: the confirmation screen picks it up
      const signup = err instanceof ApiError && err.code === ERROR_CODES.email_unconfirmed ? await checkSignup().catch(() => null) : null;
      if (signup && signup !== 'signedIn') { onPendingSignup(signup); return; }
      if (signup !== 'signedIn') setError(describeApiError(err, 'Não foi possível entrar.'));
    }
    setPending(false);
  }

  if (challenge) {
    return (
      <AuthCard>
        <TwoFactorStep
          challenge={challenge}
          completeLogin={completeLogin}
          resendLoginCode={resendLoginCode}
          onBack={(expired) => {
            setChallenge(null);
            setPassword('');
            setError(expired ? 'O login expirou. Entre com sua senha de novo.' : null);
          }}
        />
      </AuthCard>
    );
  }

  return (
    <AuthCard wide={offer !== null}>
      <div className="flex gap-16">
        <div className="flex min-w-0 flex-1 flex-col">
          <AuthHeading title="Boas-vindas de volta!" subtitle="Que bom te ver de novo!" />
          {accountNotice?.kind === 'deletionScheduled' && (
            <div className="mb-5">
              <SettingsNotice>
                {`Sua conta será excluída em ${new Date(accountNotice.dueAt).toLocaleDateString(LOCALE, { day: 'numeric', month: 'long', year: 'numeric' })}. Para cancelar, é só entrar de novo antes dessa data.`}
              </SettingsNotice>
            </div>
          )}
          <form noValidate onSubmit={handleSubmit} className="flex flex-col">
            <AuthField
              id="loginUsername"
              label="Nome de usuário"
              required
              autoFocus
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              value={username}
              onChange={setUsername}
              error={fieldErrors.username}
            />
            <AuthField
              id="loginPassword"
              className="mt-5"
              label="Senha"
              required
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              rightSlot={<PasswordToggle visible={showPassword} onToggle={() => setShowPassword((v) => !v)} />}
              value={password}
              onChange={setPassword}
              error={fieldErrors.password}
            />
            <AuthLink className="mt-1 self-start" onClick={onForgotPassword}>Esqueceu sua senha?</AuthLink>
            {error && <ErrorBanner className="mt-4">{error}</ErrorBanner>}
            <Button type="submit" size="lg" className="mt-5 h-11 w-full text-body" disabled={pending}>
              {pending && <CircleNotchIcon size={20} className="animate-spin" />}
              {pending ? 'Entrando…' : 'Entrar'}
            </Button>
            <p className="mt-2 text-label text-text-muted">
              Precisando de uma conta?{' '}
              <AuthLink onClick={onRegister}>Registre-se</AuthLink>
            </p>
          </form>
        </div>
        {offer && <DesktopAppPanel offer={offer} />}
      </div>
    </AuthCard>
  );
}
