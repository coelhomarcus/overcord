import { useTranslation } from 'react-i18next';
import { CircleNotchIcon } from '@/shared/ui/icons';
import { useRef, useState } from 'react';
import { ApiError } from '@/shared/api/transport';
import type { LoginChallenge } from '@/shared/api/transport';
import { ErrorBanner } from '@/shared/ErrorBanner';
import { describeApiError } from '@/shared/api/errorText';
import { Button } from '@/shared/ui/primitives/button';
import { OTPInput, type OTPStatus } from '@/shared/ui/motion/otp-input';
import { ERROR_CODES } from '@/shared/api/errorCodes';
import { useTransientFlag } from '@/shared/hooks/useTransientFlag';
import { AuthHeading, AuthLink } from './AuthControls';
import { AuthField } from './AuthField';

/** The second step of a login with two-step verification: the code emailed to the account, or the one its
 * authenticator app shows (or, without the phone, one of its recovery codes). An emailed code that expired or ran
 * out of tries can be replaced; a challenge that ended sends the person back to the password. */
export function TwoFactorStep({ challenge, onBack, completeLogin, resendLoginCode }: {
  challenge: LoginChallenge;
  onBack: (expired: boolean) => void;
  completeLogin: (challenge: string, code: string) => Promise<void>;
  resendLoginCode: (challenge: string) => Promise<unknown>;
}) {
  const { t } = useTranslation('auth');
  const [code, setCode] = useState('');
  const [status, setStatus] = useState<OTPStatus>('idle');
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [resent, flashResent] = useTransientFlag();
  const authenticator = challenge.method === 'authenticator';
  const [usingRecovery, setUsingRecovery] = useState(false);
  const [recoveryCode, setRecoveryCode] = useState('');
  // typing the 6th digit and clicking the button can both submit before `pending` renders
  const submittingRef = useRef(false);

  async function submit(nextCode = usingRecovery ? recoveryCode.trim() : code) {
    if (submittingRef.current) return;
    if (usingRecovery ? !nextCode : nextCode.length !== 6) {
      setStatus('error');
      setMessage(t('enterSixDigits'));
      return;
    }
    submittingRef.current = true;
    setMessage(null);
    setStatus('idle');
    setPending(true);
    try {
      await completeLogin(challenge.challenge, nextCode);
      setStatus('success');
    } catch (err) {
      if (err instanceof ApiError && err.code === ERROR_CODES.login_expired) { onBack(true); return; }
      setStatus('error');
      setMessage(describeApiError(err, t('confirmCodeFailed')));
    }
    setPending(false);
    submittingRef.current = false;
  }

  async function resend() {
    setMessage(null);
    setPending(true);
    try {
      await resendLoginCode(challenge.challenge);
      setCode('');
      setStatus('idle');
      flashResent();
    } catch (err) {
      if (err instanceof ApiError && err.code === ERROR_CODES.login_expired) { onBack(true); return; }
      setMessage(describeApiError(err, t('resendCodeFailed')));
    }
    setPending(false);
  }

  function toggleRecovery() {
    setUsingRecovery(!usingRecovery);
    setMessage(null);
    setStatus('idle');
  }

  const newBrowser = !authenticator && challenge.reason === 'new_browser';
  const subtitle = authenticator
    ? (usingRecovery ? t('recoveryCodeHelp') : t('authenticatorHelp'))
    : newBrowser
      ? t('newBrowserCodeSent', { email: challenge.email })
      : t('emailCodeSent', { email: challenge.email });

  return (
    <div className="flex flex-col">
      <AuthHeading title={newBrowser ? t('verifyNewBrowser') : t('twoFactorTitle')} subtitle={subtitle} />
      {usingRecovery ? (
        <form onSubmit={(event) => { event.preventDefault(); void submit(); }}>
          <AuthField
            id="loginRecoveryCode"
            label={t('recoveryCode')}
            hint={t('recoveryCodeHint')}
            value={recoveryCode}
            onChange={(value) => { setRecoveryCode(value); setMessage(null); setStatus('idle'); }}
            error={status === 'error' ? message ?? t('checkCode') : undefined}
            autoComplete="one-time-code"
            autoCapitalize="none"
            spellCheck={false}
            autoFocus
            disabled={pending}
          />
        </form>
      ) : (
      <OTPInput
        className="self-center items-center text-center [&>label]:font-semibold [&>label]:text-text-strong"
        label={t('verificationCode')}
        hint={authenticator ? t('authenticatorCodeHint') : t('emailCodeHint')}
        errorMessage={message ?? t('checkCode')}
        successMessage={t('codeVerified')}
        value={code}
        status={status}
        disabled={pending}
        onChange={(value) => { setCode(value); setStatus('idle'); setMessage(null); }}
        onComplete={(value) => { void submit(value); }}
        autoFocus
        aria-label={t('verificationCode')}
      />
      )}
      <Button type="button" size="lg" className="mt-5 h-12 w-full rounded-xl text-body font-semibold" disabled={pending} onClick={() => void submit()}>
        {pending && <CircleNotchIcon size={20} className="animate-spin" />}
        {pending ? t('signingIn') : t('confirm')}
      </Button>
      {message && status !== 'error' && <ErrorBanner className="mt-4">{message}</ErrorBanner>}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <AuthLink onClick={() => onBack(false)}>{t('backToSignIn')}</AuthLink>
        {authenticator ? (
          <AuthLink disabled={pending} onClick={toggleRecovery}>
            {usingRecovery ? t('useAuthenticator') : t('useRecoveryCode')}
          </AuthLink>
        ) : (
          <AuthLink disabled={pending} onClick={() => void resend()}>
            {resent ? t('codeResent') : t('resendCode')}
          </AuthLink>
        )}
      </div>
    </div>
  );
}
