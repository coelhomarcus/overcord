import { CircleNotchIcon } from '@/shared/ui/icons';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/state/AuthContext';
import { ApiError, resendSignupEmail, type PendingSignup } from '@/shared/api/api';
import { ERROR_CODES } from '@/shared/api/errorCodes';
import { describeApiError } from '@/shared/api/errorText';
import { ErrorBanner } from '@/shared/ErrorBanner';
import { Button } from '@/shared/ui/primitives/button';
import { OTPInput, type OTPStatus } from '@/shared/ui/motion/otp-input';
import { SettingsNotice } from '@/shared/ui/settings-layout';
import { useTransientFlag } from '@/shared/hooks/useTransientFlag';
import { AuthHeading, AuthLink } from './AuthControls';
import { forgetPendingSignup, rememberPendingSignup } from './pendingSignup';

// How often the waiting screen asks whether the address was confirmed elsewhere (the link opened on a phone).
const POLL_MS = 5000;
// After a 429 the server's wait is in a header this client cannot read; this is a safe pause before trying again.
const RATE_LIMITED_WAIT_SEC = 60;

const SEND_FAILURE_TEXT: Record<NonNullable<PendingSignup['sendFailure']>, string> = {
  failed: 'Não conseguimos enviar o e-mail agora. Seu cadastro está guardado: tente reenviar em alguns instantes.',
  rate_limited: 'Já enviamos vários e-mails para esse endereço. Use o código do e-mail mais recente ou aguarde para pedir outro.',
};

/** The server's own text for a name or an address another account took meanwhile: it says what to do. */
function describeRefusal(err: unknown, fallback: string): string {
  if (err instanceof ApiError && (err.code === ERROR_CODES.username_taken || err.code === ERROR_CODES.email_taken)) return err.message;
  return describeApiError(err, fallback);
}

/** Shown while a sign-up waits for its email: the emailed code typed here, or the link opened anywhere (this
 * screen notices and signs in). Nothing here can lose the sign-up: a failed or expired email is resent, and a
 * mistyped address goes back to the form. */
export function ConfirmEmailStep({ signup, onEditEmail, onBack }: {
  signup: PendingSignup;
  /** back to the filled sign-up form; absent when the sign-up was found by signing in */
  onEditEmail?: () => void;
  onBack: () => void;
}) {
  const { confirmSignupCode, checkSignup } = useAuth();
  const [current, setCurrent] = useState(signup);
  const [code, setCode] = useState('');
  const [status, setStatus] = useState<OTPStatus>('idle');
  const [message, setMessage] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(signup.emailSent === false && signup.sendFailure ? SEND_FAILURE_TEXT[signup.sendFailure] : null);
  const [pending, setPending] = useState(false);
  const [gone, setGone] = useState(false);
  const [resendIn, setResendIn] = useState(signup.resendAfterSec ?? 0);
  const [resent, flashResent] = useTransientFlag(4000);
  // typing the 6th digit and clicking the button can both submit before `pending` renders
  const submittingRef = useRef(false);

  useEffect(() => { rememberPendingSignup(); }, []);

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = window.setTimeout(() => setResendIn((left) => Math.max(0, left - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [resendIn]);

  // the link may be opened on another device: this screen signs in as soon as the server says so
  useEffect(() => {
    if (gone) return;
    let active = true;
    const poll = () => {
      if (document.visibilityState !== 'visible') return;
      checkSignup().then((result) => {
        if (!active) return;
        if (result === 'signedIn') forgetPendingSignup();
        else if (result === null) { forgetPendingSignup(); setGone(true); }
        else setCurrent((before) => ({ ...before, expired: result.expired }));
      }).catch(() => { /* offline for a moment: the next tick asks again */ });
    };
    const timer = window.setInterval(poll, POLL_MS);
    window.addEventListener('focus', poll);
    document.addEventListener('visibilitychange', poll);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener('focus', poll);
      document.removeEventListener('visibilitychange', poll);
    };
  }, [checkSignup, gone]);

  /** What a refusal means for this screen; true when it was handled as something other than a wrong code. */
  function handleRefusal(err: unknown): boolean {
    if (!(err instanceof ApiError)) return false;
    if (err.code === ERROR_CODES.registration_not_found) { forgetPendingSignup(); setGone(true); return true; }
    if (err.code === ERROR_CODES.code_expired) {
      setCurrent((before) => ({ ...before, expired: true }));
      setStatus('idle');
      setMessage(null);
      return true;
    }
    return false;
  }

  async function submit(nextCode = code) {
    if (submittingRef.current) return;
    if (nextCode.length !== 6) {
      setStatus('error');
      setMessage('Digite os 6 dígitos do código.');
      return;
    }
    submittingRef.current = true;
    setMessage(null);
    setStatus('idle');
    setPending(true);
    try {
      await confirmSignupCode(nextCode);
      setStatus('success');
      forgetPendingSignup();
    } catch (err) {
      if (!handleRefusal(err)) {
        setStatus('error');
        setMessage(describeRefusal(err, 'Não foi possível confirmar o código.'));
      }
    }
    setPending(false);
    submittingRef.current = false;
  }

  async function resend() {
    setMessage(null);
    setNotice(null);
    setPending(true);
    try {
      const result = await resendSignupEmail();
      if ('confirmed' in result) {
        // confirmed meanwhile (the link on another device): the check signs this browser in
        await checkSignup().catch(() => {});
      } else {
        setCurrent((before) => ({ ...before, ...result.confirmation }));
        setResendIn(result.confirmation.resendAfterSec ?? 0);
        setCode('');
        setStatus('idle');
        flashResent();
      }
    } catch (err) {
      if (!handleRefusal(err)) {
        if (err instanceof ApiError && err.status === 429) setResendIn(RATE_LIMITED_WAIT_SEC);
        setNotice(describeRefusal(err, 'Não foi possível reenviar o e-mail.'));
      }
    }
    setPending(false);
  }

  if (gone) {
    return (
      <div className="flex flex-col">
        <AuthHeading
          title="Cadastro não encontrado"
          subtitle="Se você já confirmou o e-mail, entre com seu usuário e senha. Se não, cadastre-se de novo: nenhuma conta foi criada sem a confirmação."
        />
        <Button type="button" size="lg" className="h-12 w-full rounded-xl text-body font-semibold" onClick={onBack}>Ir para a entrada</Button>
        {onEditEmail && <AuthLink className="mt-3 self-start" onClick={onEditEmail}>Cadastrar de novo</AuthLink>}
      </div>
    );
  }

  const resendLabel = resent ? 'E-mail reenviado' : resendIn > 0 ? `Reenviar em ${resendIn} s` : 'Reenviar e-mail';

  return (
    <div className="flex flex-col">
      <AuthHeading
        title="Confirme seu e-mail"
        subtitle={current.expired
          ? `O código e o link enviados para ${current.email} expiraram. Peça um novo e-mail para concluir o cadastro.`
          : `Enviamos um código e um link para ${current.email}. Abra o link ou digite o código para concluir o cadastro de @${current.username}.`}
      />
      {notice && <ErrorBanner className="mb-4">{notice}</ErrorBanner>}
      {current.expired ? (
        <Button type="button" size="lg" className="h-12 w-full rounded-xl text-body font-semibold" disabled={pending || resendIn > 0} onClick={() => void resend()}>
          {pending && <CircleNotchIcon size={20} className="animate-spin" />}
          {resendIn > 0 ? `Reenviar em ${resendIn} s` : 'Enviar novo e-mail'}
        </Button>
      ) : (
        <>
          <OTPInput
            className="self-center items-center text-center [&>label]:font-semibold [&>label]:text-text-strong"
            label="Código de confirmação"
            hint="Digite os 6 dígitos enviados para seu e-mail."
            errorMessage={message ?? 'Confira o código e tente novamente.'}
            successMessage="E-mail confirmado."
            value={code}
            status={status}
            disabled={pending}
            onChange={(value) => { setCode(value); setStatus('idle'); setMessage(null); }}
            onComplete={(value) => { void submit(value); }}
            autoFocus
            aria-label="Código de confirmação"
          />
          <Button type="button" size="lg" className="mt-5 h-12 w-full rounded-xl text-body font-semibold" disabled={pending} onClick={() => void submit()}>
            {pending && <CircleNotchIcon size={20} className="animate-spin" />}
            {pending ? 'Confirmando…' : 'Confirmar'}
          </Button>
          <div className="mt-4">
            <SettingsNotice>Não chegou? Confira a caixa de spam. Esta tela entra sozinha quando você abrir o link, mesmo em outro aparelho.</SettingsNotice>
          </div>
        </>
      )}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        {onEditEmail ? <AuthLink onClick={onEditEmail}>Corrigir e-mail</AuthLink> : <AuthLink onClick={onBack}>Voltar para entrar</AuthLink>}
        {!current.expired && (
          <AuthLink disabled={pending || resendIn > 0} onClick={() => void resend()}>{resendLabel}</AuthLink>
        )}
      </div>
    </div>
  );
}
