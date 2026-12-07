import { useTranslation } from 'react-i18next';
import { CheckCircleIcon, CircleNotchIcon } from '@/shared/ui/icons';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { ApiError, undoEmailChange } from '@/shared/api/api';
import { ERROR_CODES } from '@/shared/api/errorCodes';
import { describeApiError } from '@/shared/api/errorText';
import { ErrorBanner } from '@/shared/ErrorBanner';
import { Button } from '@/shared/ui/primitives/button';
import { AuthField } from './AuthField';
import { AuthBackdrop, AuthCard, AuthHeading, PasswordToggle } from './AuthLayout';
import { MIN_PASSWORD_LEN, linkTokenOf } from './credentialRules';

// Signing in again goes through a full load: the undo ended this browser's session too.
const signIn = () => window.location.assign('/');

/** Where the link in the old address's "email changed" notice lands, signed in or not. A new password goes
 * with the undo, since whoever changed the email knew the old one. */
export function EmailChangeUndoScreen({ hash }: { hash: string }) {
  const { t: translateUi } = useTranslation('authUi');
  const { t } = useTranslation('auth');
  const token = linkTokenOf(hash);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | undefined>();
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [username, setUsername] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (pending || !token) return;
    if (password.length < MIN_PASSWORD_LEN) {
      setPasswordError(password ? t('passwordHint') : t('required'));
      return;
    }
    setPasswordError(undefined);
    setMessage(null);
    setPending(true);
    try {
      setUsername((await undoEmailChange(token, password)).username);
    } catch (err) {
      const code = err instanceof ApiError ? err.code : '';
      if (code === ERROR_CODES.breached_password || code === ERROR_CODES.weak_password) setPasswordError(describeApiError(err));
      else setMessage(describeApiError(err, t('undoEmailFailed')));
    }
    setPending(false);
  }

  if (username) {
    return (
      <AuthBackdrop>
        <AuthCard>
          <div className="mb-5 flex justify-center text-green" aria-hidden>
            <CheckCircleIcon size={56} weight="fill" />
          </div>
          <AuthHeading title={t('emailRestored')} subtitle={translateUi('theUsernameAccountHasReturnedToThisEmailAndAllDevices', { username })} />
          <Button type="button" size="lg" className="h-12 w-full rounded-xl text-body font-semibold" autoFocus onClick={signIn}>{t('signIn')}</Button>
        </AuthCard>
      </AuthBackdrop>
    );
  }

  if (!token) {
    return (
      <AuthBackdrop>
        <AuthCard>
          <AuthHeading title={t('invalidLink')} subtitle={t('invalidUndoLink')} />
          <Button type="button" size="lg" className="h-12 w-full rounded-xl text-body font-semibold" onClick={signIn}>{t('goToSignIn')}</Button>
        </AuthCard>
      </AuthBackdrop>
    );
  }

  return (
    <AuthBackdrop>
      <AuthCard>
        <AuthHeading
          title={t('undoEmailChange')}
          subtitle={t('undoEmailInstructions')}
        />
        <form noValidate onSubmit={submit} className="flex flex-col">
          <AuthField
            id="emailUndoPassword"
            label={t('newPassword')}
            required
            autoFocus
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            hint={t('passwordHint')}
            rightSlot={<PasswordToggle visible={showPassword} onToggle={() => setShowPassword((v) => !v)} />}
            value={password}
            onChange={setPassword}
            error={passwordError}
          />
          {message && <ErrorBanner className="mt-4">{message}</ErrorBanner>}
          <Button type="submit" size="lg" className="mt-5 h-12 w-full rounded-xl text-body font-semibold" disabled={pending}>
            {pending && <CircleNotchIcon size={20} className="animate-spin" />}
            {pending ? t('undoingEmailChange') : t('undoChange')}
          </Button>
        </form>
      </AuthCard>
    </AuthBackdrop>
  );
}
