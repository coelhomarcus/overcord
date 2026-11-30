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
      setMessage('Digite os 6 dígitos do código.');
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
      setMessage(describeApiError(err, 'Não foi possível confirmar o código.'));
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
      setMessage(describeApiError(err, 'Não foi possível reenviar o código.'));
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
    ? (usingRecovery ? 'Digite um dos códigos de recuperação que você guardou. Cada um funciona só uma vez.' : 'Abra seu app autenticador e digite o código de 6 dígitos da Overcord.')
    : newBrowser
      ? `Este navegador ainda não entrou na sua conta. Para confirmar que é você, enviamos um código para ${challenge.email}. Ele expira em 10 minutos.`
      : `Enviamos um código para ${challenge.email}. Ele expira em 10 minutos.`;

  return (
    <div className="flex flex-col">
      <AuthHeading title={newBrowser ? 'Confirme que é você' : 'Verificação em duas etapas'} subtitle={subtitle} />
      {usingRecovery ? (
        <form onSubmit={(event) => { event.preventDefault(); void submit(); }}>
          <AuthField
            id="loginRecoveryCode"
            label="Código de recuperação"
            hint="No formato xxxxx-xxxxx."
            value={recoveryCode}
            onChange={(value) => { setRecoveryCode(value); setMessage(null); setStatus('idle'); }}
            error={status === 'error' ? message ?? 'Confira o código e tente novamente.' : undefined}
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
        label="Código de verificação"
        hint={authenticator ? 'O código muda a cada 30 segundos.' : 'Digite os 6 dígitos enviados para seu e-mail.'}
        errorMessage={message ?? 'Confira o código e tente novamente.'}
        successMessage="Código confirmado."
        value={code}
        status={status}
        disabled={pending}
        onChange={(value) => { setCode(value); setStatus('idle'); setMessage(null); }}
        onComplete={(value) => { void submit(value); }}
        autoFocus
        aria-label="Código de verificação"
      />
      )}
      <Button type="button" size="lg" className="mt-5 h-12 w-full rounded-xl text-body font-semibold" disabled={pending} onClick={() => void submit()}>
        {pending && <CircleNotchIcon size={20} className="animate-spin" />}
        {pending ? 'Entrando…' : 'Confirmar'}
      </Button>
      {message && status !== 'error' && <ErrorBanner className="mt-4">{message}</ErrorBanner>}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <AuthLink onClick={() => onBack(false)}>Voltar para entrar</AuthLink>
        {authenticator ? (
          <AuthLink disabled={pending} onClick={toggleRecovery}>
            {usingRecovery ? 'Usar o app autenticador' : 'Usar um código de recuperação'}
          </AuthLink>
        ) : (
          <AuthLink disabled={pending} onClick={() => void resend()}>
            {resent ? 'Código reenviado' : 'Reenviar código'}
          </AuthLink>
        )}
      </div>
    </div>
  );
}
