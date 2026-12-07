import { i18n as uiI18n } from '@/shared/i18n';
import { useTranslation } from 'react-i18next';
import { CircleNotchIcon } from '@/shared/ui/icons';
import { useRef, useState } from 'react';
import type { FormEvent } from 'react';

import { codeSentTo, confirmLoginAlertDisable, setLoginAlerts } from '@/shared/api/api';
import type { SecurityStatus } from '@/shared/api/api';
import { describeApiError } from '@/shared/api/errorText';
import { OTPInput, type OTPStatus } from '@/shared/ui/motion/otp-input';
import { Button } from '@/shared/ui/primitives/button';
import { Input } from '@/shared/ui/primitives/input';
import { Label } from '@/shared/ui/primitives/label';
import { Switch } from '@/shared/ui/primitives/switch';
import { SETTINGS_INLINE_PANEL, SettingsNotice, SettingsRow } from '@/shared/ui/settings-layout';

function getLoginAlertsUnavailable(translate = uiI18n.getFixedT(null, 'settingsUi')) {
  return {
    noDelivery: translate('optionEmailSendingIsNotConfiguredOnThisServerSoLoginNotices'),
    noEmail: translate('optionRegisterAnEmailInMyAccountToReceiveLoginNotices'),
  } as const;
}

type Phase = 'idle' | 'password' | 'code';

/** The switch for the email sent when a browser the account has not used lately signs in. It needs both
 * an address on the account and email delivery on the server, so without them it is disabled and says why.
 * Turning it on is immediate; turning it off asks for the password and, with two-step login on, a code sent
 * to the account email, so whoever holds a stolen session cannot silence it. */
export function LoginAlertSettings({ status, onChange }: { status: SecurityStatus; onChange: (enabled: boolean) => void }) {
  const { t: translateUi } = useTranslation('settingsUi');
  const [phase, setPhase] = useState<Phase>('idle');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  // null: the authenticator app shows the code
  const [maskedEmail, setMaskedEmail] = useState<string | null>('');
  const [otpStatus, setOtpStatus] = useState<OTPStatus>('idle');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const confirmingRef = useRef(false);

  const unavailable = !status.emailDeliveryAvailable ? 'noDelivery' : !status.hasEmail ? 'noEmail' : null;

  function reset() {
    setPhase('idle');
    setPassword('');
    setCode('');
    setOtpStatus('idle');
    setError(null);
  }

  async function turnOn() {
    setError(null);
    setPending(true);
    try {
      const saved = await setLoginAlerts(true);
      if ('loginAlertEnabled' in saved) onChange(saved.loginAlertEnabled);
    } catch (err) {
      setError(describeApiError(err, translateUi('couldNotSaveChange')));
    } finally {
      setPending(false);
    }
  }

  async function submitPassword(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setPending(true);
    try {
      const result = await setLoginAlerts(false, password);
      if ('codeRequired' in result) {
        setPassword('');
        setMaskedEmail(codeSentTo(result));
        setPhase('code');
      } else {
        reset();
        onChange(result.loginAlertEnabled);
      }
    } catch (err) {
      setError(describeApiError(err, translateUi('couldNotSaveChange')));
    } finally {
      setPending(false);
    }
  }

  async function confirm(nextCode = code) {
    if (nextCode.length !== 6 || confirmingRef.current) return;
    confirmingRef.current = true;
    setError(null);
    setPending(true);
    try {
      const saved = await confirmLoginAlertDisable(nextCode);
      reset();
      onChange(saved.loginAlertEnabled);
    } catch (err) {
      setOtpStatus('error');
      setError(describeApiError(err, translateUi('couldNotSaveChange')));
    } finally {
      setPending(false);
      confirmingRef.current = false;
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <SettingsRow
        label={translateUi('emailMeAboutNewSignIns')}
        description={status.loginAlertEnabled ? translateUi('activatedWeSentAnEmailToTheAccountWhenABrowser') : translateUi('disabledYouWillNotReceiveEmailWhenANewBrowserEnters')}
        htmlFor="loginAlertSwitch"
        disabled={unavailable !== null}
      >
        <Switch
          id="loginAlertSwitch"
          aria-label={translateUi('emailMeAboutNewSignIns')}
          size="lg"
          checked={status.loginAlertEnabled}
          disabled={pending || phase !== 'idle' || unavailable !== null}
          onCheckedChange={(checked) => {
            setError(null);
            if (checked) void turnOn();
            else setPhase('password');
          }}
        />
      </SettingsRow>
      {unavailable && <SettingsNotice tone="info">{getLoginAlertsUnavailable(translateUi)[unavailable]}</SettingsNotice>}
      {phase === 'idle' && error && <p role="alert" className="text-label text-red-text">{error}</p>}
      {phase === 'password' && (
        <form onSubmit={submitPassword} className={`flex flex-col gap-3 ${SETTINGS_INLINE_PANEL}`}>
          <p className="text-label text-text-muted">{translateUi('confirmYourPasswordToDisableLoginNotices')}</p>
          <div>
            <Label htmlFor="loginAlertPassword" className="text-label text-text-muted">{translateUi('currentPassword')}</Label>
            <Input id="loginAlertPassword" type="password" autoComplete="current-password" autoFocus value={password} onChange={(e) => { setPassword(e.target.value); setError(null); }} />
          </div>
          {error && <p role="alert" className="text-label text-red-text">{error}</p>}
          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" size="sm" variant="destructive" disabled={pending || !password}>
              {pending && <CircleNotchIcon size={20} className="animate-spin" />}
              <span>{translateUi('disable')}</span>
            </Button>
            <Button type="button" variant="ghost" size="sm" disabled={pending} onClick={reset}>
              <span>{translateUi('cancel')}</span>
            </Button>
          </div>
        </form>
      )}
      {phase === 'code' && (
        <div className={`flex flex-col gap-3 ${SETTINGS_INLINE_PANEL}`}>
          <p className="text-label text-text-muted">{maskedEmail === null ? translateUi('enterTheDigitCodeThatYourAuthenticatorAppNowShows') : translateUi('enterTheCodeSentToMaskedemailItExpiresInMinutes', { maskedEmail })}</p>
          <OTPInput
            label={translateUi('confirmationCode')}
            errorMessage={error ?? translateUi('checkTheCodeAndTryAgain')}
            value={code}
            status={otpStatus}
            disabled={pending}
            autoFocus
            onChange={(value) => { setCode(value); setOtpStatus('idle'); setError(null); }}
            onComplete={(value) => { void confirm(value); }}
            aria-label={translateUi('confirmationCode')}
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" size="sm" variant="destructive" disabled={pending || code.length !== 6} onClick={() => void confirm()}>
              {pending && <CircleNotchIcon size={20} className="animate-spin" />}
              <span>{translateUi('disable')}</span>
            </Button>
            <Button type="button" variant="ghost" size="sm" disabled={pending} onClick={reset}>
              <span>{translateUi('cancel')}</span>
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
