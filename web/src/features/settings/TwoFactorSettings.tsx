import { i18n as uiI18n } from '@/shared/i18n';
import { useTranslation } from 'react-i18next';
import { CheckIcon, CircleNotchIcon, EnvelopeIcon } from '@/shared/ui/icons';
import { useRef, useState } from 'react';
import type { FormEvent } from 'react';

import { codeSentTo, confirmTwoFactorDisable, confirmTwoFactorEnable, disableTwoFactor, requestTwoFactorEnable } from '@/shared/api/api';
import type { SecurityStatus } from '@/shared/api/api';
import { describeApiError } from '@/shared/api/errorText';
import { OTPInput, type OTPStatus } from '@/shared/ui/motion/otp-input';
import { Button } from '@/shared/ui/primitives/button';
import { Input } from '@/shared/ui/primitives/input';
import { Label } from '@/shared/ui/primitives/label';
import { Switch } from '@/shared/ui/primitives/switch';
import { SETTINGS_INLINE_PANEL, SettingsNotice, SettingsRow } from '@/shared/ui/settings-layout';

function getTwoFactorUnavailable(translate = uiI18n.getFixedT(null, 'settingsUi')) {
  return {
    noDelivery: translate('optionSendingEmailsIsNotConfiguredOnThisServerSoTwoStep'),
    noEmail: translate('optionAddAnEmailToMyAccountSoYouCanEnableTwo'),
  } as const;
}

type Phase = 'idle' | 'enable-password' | 'enable-code' | 'disable-password' | 'disable-code';

/** The switch for two-step login by email. Turning it on asks for the password, then for a code sent to
 * the account email (which proves the address works before logins depend on it); turning it off asks
 * for the password and then a code sent to that same email, so the password alone cannot remove it. */
export function TwoFactorSettings({ status, onChange }: { status: SecurityStatus; onChange: (enabled: boolean) => void }) {
  const { t: translateUi } = useTranslation('settingsUi');
  const [phase, setPhase] = useState<Phase>('idle');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  // null: the authenticator app shows the code
  const [maskedEmail, setMaskedEmail] = useState<string | null>('');
  const [otpStatus, setOtpStatus] = useState<OTPStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const confirmingRef = useRef(false);

  const unavailable = !status.emailDeliveryAvailable ? 'noDelivery' : !status.hasEmail ? 'noEmail' : null;
  // an authenticator app replaces the email as the second factor: the switch would change nothing
  const replaced = status.authenticator?.enabled === true;
  // turning it off stays possible even when it could not be turned on again
  const switchDisabled = replaced || pending || phase !== 'idle' || (unavailable !== null && !status.twoFactorEnabled);

  function reset() {
    setPhase('idle');
    setPassword('');
    setCode('');
    setOtpStatus('idle');
    setError(null);
  }

  async function submitPassword(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setPending(true);
    try {
      if (phase === 'disable-password') {
        const result = await disableTwoFactor(password);
        if ('codeRequired' in result) {
          setPassword('');
          setMaskedEmail(codeSentTo(result));
          setPhase('disable-code');
        } else {
          reset();
          onChange(false);
        }
      } else {
        await requestTwoFactorEnable(password);
        setPassword('');
        setPhase('enable-code');
      }
    } catch (err) {
      setError(describeApiError(err, phase === 'disable-password' ? translateUi('unableToDisable') : translateUi('couldNotSendCode')));
    } finally {
      setPending(false);
    }
  }

  async function confirm(nextCode = code) {
    if (nextCode.length !== 6 || confirmingRef.current) return;
    confirmingRef.current = true;
    setError(null);
    setPending(true);
    const disabling = phase === 'disable-code';
    try {
      if (disabling) await confirmTwoFactorDisable(nextCode);
      else await confirmTwoFactorEnable(nextCode);
      reset();
      onChange(!disabling);
    } catch (err) {
      setOtpStatus('error');
      setError(describeApiError(err, disabling ? translateUi('unableToDisable') : translateUi('couldNotActivate')));
    } finally {
      setPending(false);
      confirmingRef.current = false;
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <SettingsRow
        label={translateUi('eMailCodeOnEntry')}
        description={status.twoFactorEnabled ? translateUi('activatedEnteringThePasswordAlsoAsksForACodeSentTo') : translateUi('deactivatedWithItEnabledEnteringThePasswordAlsoAsksForA')}
        htmlFor="twoFactorSwitch"
        disabled={replaced || (unavailable !== null && !status.twoFactorEnabled)}
      >
        <Switch
          id="twoFactorSwitch"
          aria-label={translateUi('eMailCodeOnEntry')}
          size="lg"
          checked={status.twoFactorEnabled}
          disabled={switchDisabled}
          onCheckedChange={(checked) => { setError(null); setPhase(checked ? 'enable-password' : 'disable-password'); }}
        />
      </SettingsRow>
      {replaced && <SettingsNotice tone="info">{translateUi('withTheAuthenticatorAppEnabledLoginNoLongerUsesTheCode')}</SettingsNotice>}
      {!replaced && unavailable && !status.twoFactorEnabled && (
        <SettingsNotice tone="info">{getTwoFactorUnavailable(translateUi)[unavailable]}</SettingsNotice>
      )}
      {(phase === 'enable-password' || phase === 'disable-password') && (
        <form onSubmit={submitPassword} className={`flex flex-col gap-3 ${SETTINGS_INLINE_PANEL}`}>
          <p className="text-label text-text-muted">
            {phase === 'enable-password' ? translateUi('confirmYourPasswordThenWeWillSendACodeToThe') : translateUi('confirmYourPasswordThenWeWillSendACodeToThe2')}
          </p>
          <div>
            <Label htmlFor="twoFactorPassword" className="text-label text-text-muted">{translateUi('currentPassword')}</Label>
            <Input id="twoFactorPassword" type="password" autoComplete="current-password" autoFocus value={password} onChange={(e) => { setPassword(e.target.value); setError(null); }} />
          </div>
          {error && <p role="alert" className="text-label text-red-text">{error}</p>}
          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" size="sm" disabled={pending || !password}>
              {pending ? <CircleNotchIcon size={20} className="animate-spin" /> : <EnvelopeIcon size={20} weight="fill" />}
              <span>{translateUi('sendCode')}</span>
            </Button>
            <Button type="button" variant="ghost" size="sm" disabled={pending} onClick={reset}>
              <span>{translateUi('cancel')}</span>
            </Button>
          </div>
        </form>
      )}
      {(phase === 'enable-code' || phase === 'disable-code') && (
        <div className={`flex flex-col gap-3 ${SETTINGS_INLINE_PANEL}`}>
          <p className="text-label text-text-muted">
            {phase === 'enable-code' ? translateUi('weSentACodeToTheAccountEMailItExpires') : maskedEmail === null ? translateUi('enterTheDigitCodeThatYourAuthenticatorAppNowShows') : translateUi('enterTheCodeSentToMaskedemailItExpiresInMinutes', { maskedEmail })}
          </p>
          <OTPInput
            label={phase === 'enable-code' ? translateUi('activationCode') : translateUi('deactivationCode')}
            hint={phase === 'disable-code' && maskedEmail === null ? translateUi('theDigitsThatTheAppShowsNow') : translateUi('enterTheDigitsSentToYourEmail')}
            errorMessage={error ?? translateUi('checkTheCodeAndTryAgain')}
            value={code}
            status={otpStatus}
            disabled={pending}
            autoFocus
            onChange={(value) => { setCode(value); setOtpStatus('idle'); setError(null); }}
            onComplete={(value) => { void confirm(value); }}
            aria-label={phase === 'enable-code' ? translateUi('activationCode') : translateUi('deactivationCode')}
          />
          <div className="flex flex-wrap items-center gap-2">
            {phase === 'enable-code' ? (
              <Button type="button" size="sm" disabled={pending || code.length !== 6} onClick={() => void confirm()}>
                {pending ? <CircleNotchIcon size={20} className="animate-spin" /> : <CheckIcon size={20} weight="fill" />}
                <span>{translateUi('enable')}</span>
              </Button>
            ) : (
              <Button type="button" size="sm" variant="destructive" disabled={pending || code.length !== 6} onClick={() => void confirm()}>
                {pending && <CircleNotchIcon size={20} className="animate-spin" />}
                <span>{translateUi('disable')}</span>
              </Button>
            )}
            <Button type="button" variant="ghost" size="sm" disabled={pending} onClick={reset}>
              <span>{translateUi('cancel')}</span>
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
