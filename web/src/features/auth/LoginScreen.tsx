import { useTranslation } from 'react-i18next';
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
import { TwoFactorStep } from './TwoFactorStep';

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
  const { t, i18n } = useTranslation('auth');
  const { login, completeLogin, checkSignup, accountNotice } = useAuth();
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
      username: username.trim() ? undefined : t('required'),
      password: password ? undefined : t('required'),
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
      if (signup !== 'signedIn') setError(describeApiError(err, t('signInFailed')));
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
            setError(expired ? t('signInExpired') : null);
          }}
        />
      </AuthCard>
    );
  }

  return (
    <AuthCard>
      <AuthHeading title={t('loginTitle')} subtitle={t('loginSubtitle')} />
      {accountNotice?.kind === 'deletionScheduled' && (
        <div className="mb-5">
          <SettingsNotice>
            {t('scheduledDeletion', { date: new Date(accountNotice.dueAt).toLocaleDateString(i18n.resolvedLanguage, { day: 'numeric', month: 'long', year: 'numeric' }) })}
          </SettingsNotice>
        </div>
      )}
      <form noValidate onSubmit={handleSubmit} className="flex flex-col">
        <AuthField
          id="loginUsername"
          label={t('username')}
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
          label={t('password')}
          required
          type={showPassword ? 'text' : 'password'}
          autoComplete="current-password"
          rightSlot={<PasswordToggle visible={showPassword} onToggle={() => setShowPassword((v) => !v)} />}
          value={password}
          onChange={setPassword}
          error={fieldErrors.password}
        />
        <AuthLink className="mt-2 self-start" onClick={onForgotPassword}>{t('forgotPassword')}</AuthLink>
        {error && <ErrorBanner className="mt-4">{error}</ErrorBanner>}
        <Button type="submit" size="lg" className="mt-5 h-12 w-full rounded-xl text-body font-semibold" disabled={pending}>
          {pending && <CircleNotchIcon size={20} className="animate-spin" />}
          {pending ? t('signingIn') : t('signIn')}
        </Button>
        <p className="mt-4 text-center text-label text-text-muted">
          {t('needAccount')}{' '}
          <AuthLink onClick={onRegister}>{t('signUp')}</AuthLink>
        </p>
      </form>
    </AuthCard>
  );
}
