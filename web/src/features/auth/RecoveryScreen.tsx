import { useTranslation } from 'react-i18next';
import { CheckCircleIcon, CircleNotchIcon } from '@/shared/ui/icons';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { ApiError, requestPasswordRecovery, resetPassword } from '@/shared/api/api';
import { ErrorBanner } from '@/shared/ErrorBanner';
import { describeApiError } from '@/shared/api/errorText';
import { ERROR_CODES } from '@/shared/api/errorCodes';
import { Button } from '@/shared/ui/primitives/button';
import { OTPInput, type OTPStatus } from '@/shared/ui/motion/otp-input';
import { AuthField } from './AuthField';
import { AuthCard, AuthHeading, AuthLink, PasswordToggle } from './AuthLayout';
import { MIN_PASSWORD_LEN, recoveryIdentifierOf } from './credentialRules';

type Step = 'request' | 'reset' | 'done';

/** "Forgot your password?": a code to the account's email, then the code and a new password. */
export function RecoveryScreen({ onBack }: { onBack: () => void }) {
  const { t } = useTranslation('auth');
  const [step, setStep] = useState<Step>('request');
  const [identifierValue, setIdentifierValue] = useState('');
  const [identifierError, setIdentifierError] = useState<string | undefined>();
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | undefined>();
  const [status, setStatus] = useState<OTPStatus>('idle');
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const identifier = recoveryIdentifierOf(identifierValue);

  async function requestCode(e: FormEvent) {
    e.preventDefault();
    if (pending) return;
    setMessage(null);
    if (!identifier.value) { setIdentifierError(t('required')); return; }
    setIdentifierError(undefined);
    setPending(true);
    try {
      await requestPasswordRecovery(identifier);
      setCode('');
      setStatus('idle');
      setStep('reset');
    } catch (err) {
      setMessage(describeApiError(err, t('sendCodeFailed')));
    }
    setPending(false);
  }

  async function submitReset(nextCode = code) {
    if (pending) return;
    if (nextCode.length !== 6) {
      setStatus('error');
      setMessage(t('enterSixDigits'));
      return;
    }
    if (password.length < MIN_PASSWORD_LEN) {
      setPasswordError(password ? t('passwordHint') : t('required'));
      return;
    }
    setPasswordError(undefined);
    setMessage(null);
    setStatus('idle');
    setPending(true);
    try {
      await resetPassword(identifier, nextCode, password);
      setStep('done');
    } catch (err) {
      // the code is still good, so the refusal goes under the password
      if (err instanceof ApiError && err.code === ERROR_CODES.breached_password) setPasswordError(describeApiError(err));
      else {
        setStatus('error');
        setMessage(describeApiError(err, t('resetFailed')));
      }
    }
    setPending(false);
  }

  if (step === 'done') {
    return (
      <AuthCard>
        <div className="mb-5 flex justify-center text-green" aria-hidden>
          <CheckCircleIcon size={56} weight="fill" />
        </div>
        <AuthHeading title={t('passwordChanged')} subtitle={t('passwordChangedHelp')} />
        <Button type="button" size="lg" className="h-12 w-full rounded-xl text-body font-semibold" autoFocus onClick={onBack}>
          {t('signIn')}
        </Button>
      </AuthCard>
    );
  }

  if (step === 'request') {
    return (
      <AuthCard>
        <AuthHeading title={t('forgotPassword')} subtitle={t('recoveryInstructions')} />
        <form noValidate onSubmit={requestCode} className="flex flex-col">
          <AuthField
            id="recoveryIdentifier"
            label={t('emailOrUsername')}
            required
            autoFocus
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            value={identifierValue}
            onChange={setIdentifierValue}
            error={identifierError}
          />
          {message && <ErrorBanner className="mt-4">{message}</ErrorBanner>}
          <Button type="submit" size="lg" className="mt-5 h-12 w-full rounded-xl text-body font-semibold" disabled={pending}>
            {pending && <CircleNotchIcon size={20} className="animate-spin" />}
            {pending ? t('sending') : t('sendCode')}
          </Button>
        </form>
        <AuthLink className="mt-3" onClick={onBack}>{t('backToSignIn')}</AuthLink>
      </AuthCard>
    );
  }

  return (
    <AuthCard>
      <AuthHeading
        title={t('resetPassword')}
        subtitle={identifier.type === 'email' ? t('recoverCodeSent', { email: identifier.value }) : t('recoveryCodeSentToAccount')}
      />
      <form noValidate onSubmit={(e) => { e.preventDefault(); void submitReset(); }} className="flex flex-col">
        <OTPInput
          className="self-center items-center text-center [&>label]:font-semibold [&>label]:text-text-strong"
          label={t('recoveryCode')}
          hint={t('emailCodeHint')}
          errorMessage={message ?? t('checkCode')}
          successMessage=""
          value={code}
          status={status}
          disabled={pending}
          onChange={(value) => { setCode(value); setStatus('idle'); setMessage(null); }}
          // the code usually comes first: with no password yet, the full code moves on to it
          onComplete={(value) => {
            if (password.length >= MIN_PASSWORD_LEN) void submitReset(value);
            else document.getElementById('recoveryPassword')?.focus();
          }}
          autoFocus
          aria-label={t('recoveryCode')}
        />
        <AuthField
          id="recoveryPassword"
          className="mt-5"
          label={t('newPassword')}
          required
          type={showPassword ? 'text' : 'password'}
          autoComplete="new-password"
          hint={t('passwordHint')}
          rightSlot={<PasswordToggle visible={showPassword} onToggle={() => setShowPassword((v) => !v)} />}
          value={password}
          onChange={setPassword}
          error={passwordError}
        />
        <Button type="submit" size="lg" className="mt-5 h-12 w-full rounded-xl text-body font-semibold" disabled={pending}>
          {pending && <CircleNotchIcon size={20} className="animate-spin" />}
          {pending ? t('saving') : t('changePassword')}
        </Button>
      </form>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <AuthLink onClick={onBack}>{t('backToSignIn')}</AuthLink>
        <AuthLink onClick={() => { setStep('request'); setStatus('idle'); setMessage(null); }}>{t('changeEmailOrUsername')}</AuthLink>
      </div>
    </AuthCard>
  );
}
