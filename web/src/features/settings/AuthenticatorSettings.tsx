import { i18n as uiI18n } from '@/shared/i18n';
import { useTranslation } from 'react-i18next';
import { CheckIcon, CircleNotchIcon, DownloadSimpleIcon, KeyIcon } from '@/shared/ui/icons';
import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { encode } from 'uqr';

import {
  confirmAuthenticatorDisable, confirmAuthenticatorSetup, confirmRecoveryCodes, requestAuthenticatorDisable, requestRecoveryCodes,
  startAuthenticatorSetup, verifyAuthenticatorSetupEmail,
} from '@/shared/api/api';
import type { AuthenticatorSetup, SecurityStatus } from '@/shared/api/api';
import { describeApiError } from '@/shared/api/errorText';
import { CopyLabel, CopyStatusIcon } from '@/shared/CopyFeedback';
import { useCopyToClipboard } from '@/shared/hooks/useCopyToClipboard';
import { OTPInput, type OTPStatus } from '@/shared/ui/motion/otp-input';
import { Button } from '@/shared/ui/primitives/button';
import { Input } from '@/shared/ui/primitives/input';
import { Label } from '@/shared/ui/primitives/label';
import { SETTINGS_INLINE_PANEL, SettingsNotice, SettingsRow } from '@/shared/ui/settings-layout';
import { plural } from '@/shared/lib/plural';

function getAuthenticatorPasswordHint(translate = uiI18n.getFixedT(null, 'settingsUi')) {
  return {
    setup: translate('optionConfirmYourPasswordToConfigureTheAuthenticatorApp'),
    disable: translate('optionConfirmYourPasswordThenEnterAnAppCodeOrARecovery'),
    recovery: translate('optionConfirmYourPasswordThenEnterAnAppCodeTheCurrentRecovery'),
  } as const;
}

type Flow = 'setup' | 'disable' | 'recovery';
type Phase =
  | { step: 'idle' }
  | { step: 'password'; flow: Flow }
  | { step: 'email'; email: string }
  | { step: 'scan'; setup: AuthenticatorSetup }
  | { step: 'code'; flow: 'disable' | 'recovery' }
  | { step: 'codes'; codes: string[] };

type Authenticator = NonNullable<SecurityStatus['authenticator']>;

/** An authenticator app as the account's second factor (Microsoft or Google Authenticator, 1Password…). Setting
 * it up asks the password (and, with two-step login by email on, a code to that email), shows a QR code, and takes
 * a code from the app; the recovery codes are shown once, then. Turning it off or replacing the recovery codes asks
 * the password and a code from the app or a recovery code. */
export function AuthenticatorSettings({ status, onChange }: { status: Authenticator; onChange: (next: Authenticator) => void }) {
  const { t: translateUi } = useTranslation('settingsUi');
  const [phase, setPhase] = useState<Phase>({ step: 'idle' });
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [otpStatus, setOtpStatus] = useState<OTPStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  // typing the 6th digit and clicking the button can both submit before `pending` renders
  const submittingRef = useRef(false);

  function reset() {
    setPhase({ step: 'idle' });
    setPassword('');
    setCode('');
    setOtpStatus('idle');
    setError(null);
  }

  function start(flow: Flow) {
    reset();
    setPhase({ step: 'password', flow });
  }

  async function run(action: () => Promise<void>, fallback: string) {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setError(null);
    setPending(true);
    try {
      await action();
    } catch (err) {
      setOtpStatus('error');
      setError(describeApiError(err, fallback));
    } finally {
      setPending(false);
      submittingRef.current = false;
    }
  }

  function submitPassword(event: FormEvent, flow: Flow) {
    event.preventDefault();
    void run(async () => {
      if (flow === 'setup') {
        const result = await startAuthenticatorSetup(password);
        setPhase('codeRequired' in result ? { step: 'email', email: result.email } : { step: 'scan', setup: result });
      } else {
        await (flow === 'disable' ? requestAuthenticatorDisable(password) : requestRecoveryCodes(password));
        setPhase({ step: 'code', flow });
      }
      setPassword('');
      setCode('');
    }, translateUi('couldnTGoOn'));
  }

  function submitEmailCode(next = code) {
    if (next.length !== 6) return;
    void run(async () => {
      setPhase({ step: 'scan', setup: await verifyAuthenticatorSetupEmail(next) });
      setCode('');
      setOtpStatus('idle');
    }, translateUi('couldnTGoOn'));
  }

  function submitAppCode(next = code) {
    if (next.length !== 6) return;
    void run(async () => {
      const { recoveryCodes } = await confirmAuthenticatorSetup(next);
      onChange({ ...status, enabled: true, recoveryCodesLeft: recoveryCodes.length });
      setCode('');
      setPhase({ step: 'codes', codes: recoveryCodes });
    }, translateUi('couldNotConfirmAppCode'));
  }

  function submitChallenge(event: FormEvent, flow: 'disable' | 'recovery') {
    event.preventDefault();
    const typed = code.trim();
    if (!typed) return;
    void run(async () => {
      if (flow === 'disable') {
        await confirmAuthenticatorDisable(typed);
        onChange({ ...status, enabled: false, recoveryCodesLeft: 0 });
        reset();
      } else {
        const { recoveryCodes } = await confirmRecoveryCodes(typed);
        onChange({ ...status, recoveryCodesLeft: recoveryCodes.length });
        setCode('');
        setPhase({ step: 'codes', codes: recoveryCodes });
      }
    }, translateUi('couldnTGoOn'));
  }

  const busy = phase.step !== 'idle';

  return (
    <div className="flex flex-col gap-4">
      <SettingsRow
        label={translateUi('authenticatorApp')}
        description={status.enabled
          ? plural(status.recoveryCodesLeft, translateUi('activatedLogInAsksForAppCodeLeftRecoverycodesleftRecoveryCode', { recoveryCodesLeft: status.recoveryCodesLeft }), translateUi('activatedEnterAsksForAppCodeRemainsRecoverycodesleftRecoveryCodes', { recoveryCodesLeft: status.recoveryCodesLeft }))
          : translateUi('deactivatedWithItEnabledEnteringThePasswordAsksForTheApp')}
        disabled={!status.available && !status.enabled}
      >
        {status.enabled ? (
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="secondary" disabled={busy || pending} onClick={() => start('recovery')}>
              {translateUi('generateNewCodes')}
            </Button>
            <Button type="button" size="sm" variant="danger-outline" disabled={busy || pending} onClick={() => start('disable')}>
              {translateUi('disable')}
            </Button>
          </div>
        ) : (
          <Button type="button" size="sm" disabled={!status.available || busy || pending} onClick={() => start('setup')}>
            {translateUi('configure')}
          </Button>
        )}
      </SettingsRow>
      {!status.available && !status.enabled && <SettingsNotice tone="info">{translateUi('thisServerDoesNotOfferAuthenticatorAppAskTheAdministrationTo')}</SettingsNotice>}
      {status.enabled && status.recoveryCodesLeft <= 2 && phase.step === 'idle' && (
        <SettingsNotice tone="warning">{plural(status.recoveryCodesLeft, translateUi('onlyRecoverycodesleftRecoveryCodeRemainsGenerateNewBeforeYouRunOut', { recoveryCodesLeft: status.recoveryCodesLeft }), translateUi('onlyRecoverycodesleftRecoveryCodesRemainGenerateNewOnesBeforeYouRun', { recoveryCodesLeft: status.recoveryCodesLeft }))}</SettingsNotice>
      )}

      {phase.step === 'password' && (
        <form onSubmit={(event) => submitPassword(event, phase.flow)} className={`flex flex-col gap-3 ${SETTINGS_INLINE_PANEL}`}>
          <p className="text-label text-text-muted">{getAuthenticatorPasswordHint(translateUi)[phase.flow]}</p>
          <div>
            <Label htmlFor="authenticatorPassword" className="text-label text-text-muted">{translateUi('currentPassword')}</Label>
            <Input id="authenticatorPassword" type="password" autoComplete="current-password" autoFocus value={password} onChange={(e) => { setPassword(e.target.value); setError(null); }} />
          </div>
          {error && <p role="alert" className="text-label text-red-text">{error}</p>}
          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" size="sm" disabled={pending || !password}>
              {pending && <CircleNotchIcon size={20} className="animate-spin" />}
              <span>{translateUi('continue')}</span>
            </Button>
            <Button type="button" variant="ghost" size="sm" disabled={pending} onClick={reset}>{translateUi('cancel')}</Button>
          </div>
        </form>
      )}

      {phase.step === 'email' && (
        <div className={`flex flex-col gap-3 ${SETTINGS_INLINE_PANEL}`}>
          <p className="text-label text-text-muted">{translateUi('sinceTheAccountUsesTheCodeByEMailWeSend', { email: phase.email })}</p>
          <OTPInput
            label={translateUi('eMailCode')}
            hint={translateUi('enterTheDigitsSentToYourEmail')}
            errorMessage={error ?? translateUi('checkTheCodeAndTryAgain')}
            value={code}
            status={otpStatus}
            disabled={pending}
            autoFocus
            onChange={(value) => { setCode(value); setOtpStatus('idle'); setError(null); }}
            onComplete={submitEmailCode}
            aria-label={translateUi('eMailCode')}
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" size="sm" disabled={pending || code.length !== 6} onClick={() => submitEmailCode()}>{translateUi('continue')}</Button>
            <Button type="button" variant="ghost" size="sm" disabled={pending} onClick={reset}>{translateUi('cancel')}</Button>
          </div>
        </div>
      )}

      {phase.step === 'scan' && (
        <div className={`flex flex-col gap-4 ${SETTINGS_INLINE_PANEL}`}>
          <p className="text-label text-text-muted">{translateUi('readTheQrCodeWithTheAuthenticatorAppOrEnterThe')}</p>
          <div className="flex flex-wrap items-center gap-4">
            <QrCode value={phase.setup.uri} label={translateUi('qrCodeForTheAuthenticatorApp')} />
            <ManualKey secret={phase.setup.secret} />
          </div>
          <OTPInput
            label={translateUi('appCode')}
            hint={translateUi('theDigitsThatTheAppShowsNow')}
            errorMessage={error ?? translateUi('checkTheCodeAndTryAgain')}
            value={code}
            status={otpStatus}
            disabled={pending}
            onChange={(value) => { setCode(value); setOtpStatus('idle'); setError(null); }}
            onComplete={submitAppCode}
            aria-label={translateUi('appCode')}
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" size="sm" disabled={pending || code.length !== 6} onClick={() => submitAppCode()}>
              {pending ? <CircleNotchIcon size={20} className="animate-spin" /> : <CheckIcon size={20} weight="fill" />}
              <span>{translateUi('enable')}</span>
            </Button>
            <Button type="button" variant="ghost" size="sm" disabled={pending} onClick={reset}>{translateUi('cancel')}</Button>
          </div>
        </div>
      )}

      {phase.step === 'code' && (
        <form onSubmit={(event) => submitChallenge(event, phase.flow)} className={`flex flex-col gap-3 ${SETTINGS_INLINE_PANEL}`}>
          <p className="text-label text-text-muted">{translateUi('enterTheDigitCodeOfTheAuthenticatorAppOrOneOf')}</p>
          <div>
            <Label htmlFor="authenticatorChallenge" className="text-label text-text-muted">{translateUi('appCodeOrRecovery')}</Label>
            <Input id="authenticatorChallenge" autoComplete="one-time-code" autoCapitalize="none" spellCheck={false} autoFocus value={code} onChange={(e) => { setCode(e.target.value); setError(null); }} />
          </div>
          {error && <p role="alert" className="text-label text-red-text">{error}</p>}
          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" size="sm" variant={phase.flow === 'disable' ? 'destructive' : 'default'} disabled={pending || !code.trim()}>
              {pending && <CircleNotchIcon size={20} className="animate-spin" />}
              <span>{phase.flow === 'disable' ? translateUi('disable') : translateUi('generateNewCodes')}</span>
            </Button>
            <Button type="button" variant="ghost" size="sm" disabled={pending} onClick={reset}>{translateUi('cancel')}</Button>
          </div>
        </form>
      )}

      {phase.step === 'codes' && <RecoveryCodes codes={phase.codes} onDone={reset} />}
    </div>
  );
}

/** Black on white whatever the theme: that is what phone cameras read reliably. */
function QrCode({ value, label }: { value: string; label: string }) {
  const { data, size } = encode(value, { border: 2 });
  let path = '';
  data.forEach((row, y) => row.forEach((dark, x) => { if (dark) path += `M${x} ${y}h1v1h-1z`; }));
  return (
    <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label} shapeRendering="crispEdges" className="size-44 flex-none rounded-lg">
      <rect width={size} height={size} fill="#fff" />
      <path d={path} fill="#000" />
    </svg>
  );
}

/** The key for apps that cannot scan, in groups of four as apps show it. */
function ManualKey({ secret }: { secret: string }) {
  const { t: translateUi } = useTranslation('settingsUi');
  const { copied, copy } = useCopyToClipboard();
  return (
    <div className="flex min-w-0 flex-1 basis-56 flex-col gap-1.5">
      <span className="text-caption font-medium text-text-muted">{translateUi('keyToEnterIntoTheApp')}</span>
      <code className="select-text break-all font-mono text-label text-text-primary">{secret.match(/.{1,4}/g)?.join(' ')}</code>
      <Button type="button" size="sm" variant="secondary" className="self-start" onClick={() => void copy(secret)}>
        <CopyStatusIcon copied={copied} size={16} />
        <CopyLabel copied={copied}>{translateUi('copyKey')}</CopyLabel>
      </Button>
    </div>
  );
}

function RecoveryCodes({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  const { t: translateUi } = useTranslation('settingsUi');
  const { copied, copy } = useCopyToClipboard();
  const text = codes.join('\n');

  function download() {
    const url = URL.createObjectURL(new Blob([translateUi('overcordRecoveryCodesEachOneWorksOnceText', { text })], { type: 'text/plain' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'overcord-recovery-codes.txt';
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className={`flex flex-col gap-3 ${SETTINGS_INLINE_PANEL}`}>
      <p className="flex items-center gap-2 text-body font-semibold text-text-strong">
        <KeyIcon size={20} weight="fill" aria-hidden />
        {translateUi('recoveryCodes')}
      </p>
      <p className="text-label text-text-muted">{translateUi('keepTheseCodesInASafePlaceIfYouLoseYour')}</p>
      <ul aria-label={translateUi('recoveryCodes')} className="grid grid-cols-2 gap-x-6 gap-y-1.5 rounded-md border border-border bg-surface-app p-3 font-mono text-label text-text-primary sm:grid-cols-[repeat(2,max-content)]">
        {codes.map((code) => <li key={code} className="select-text">{code}</li>)}
      </ul>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" size="sm" variant="secondary" onClick={() => void copy(text)}>
          <CopyStatusIcon copied={copied} size={16} />
          <CopyLabel copied={copied}>{translateUi('copyCodes')}</CopyLabel>
        </Button>
        <Button type="button" size="sm" variant="secondary" onClick={download}>
          <DownloadSimpleIcon size={16} />
          <span>{translateUi('downloadTxt')}</span>
        </Button>
        <Button type="button" size="sm" onClick={onDone}>{translateUi('iSavedTheCodes')}</Button>
      </div>
    </div>
  );
}
