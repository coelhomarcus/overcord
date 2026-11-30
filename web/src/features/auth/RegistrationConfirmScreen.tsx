import { CheckCircleIcon, CircleNotchIcon } from '@/shared/ui/icons';
import { useEffect, useRef, useState } from 'react';
import { ApiError, confirmSignup, resendSignupEmail } from '@/shared/api/api';
import { ERROR_CODES } from '@/shared/api/errorCodes';
import { describeApiError } from '@/shared/api/errorText';
import { ErrorBanner } from '@/shared/ErrorBanner';
import { Button } from '@/shared/ui/primitives/button';
import { AuthBackdrop, AuthCard, AuthHeading } from './AuthLayout';
import { linkTokenOf } from './credentialRules';
import { forgetPendingSignup } from './pendingSignup';

// Leaving goes through a full load: a confirmation may have just signed this browser in.
const goToApp = () => window.location.assign('/');

type State =
  | { kind: 'confirming' }
  | { kind: 'confirmed'; username: string; alreadyConfirmed: boolean }
  | { kind: 'expired'; resending: boolean; error: string | null }
  | { kind: 'resent'; email: string }
  | { kind: 'failed'; title: string; message: string };

/** Where the link of a sign-up's confirmation email lands, in any browser. It confirms at once: the browser that
 * signed up goes straight into the new account; another one is told to sign in (it is remembered, so no extra
 * code is asked). An expired link sends a new email from here. */
export function RegistrationConfirmScreen({ hash }: { hash: string }) {
  const token = linkTokenOf(hash);
  const [state, setState] = useState<State>(token ? { kind: 'confirming' } : {
    kind: 'failed', title: 'Link inválido', message: 'Abra o link completo do e-mail de confirmação. Se ele não funcionar, cadastre-se de novo.',
  });
  // StrictMode runs effects twice in development; the second call would only read "already confirmed"
  const startedRef = useRef(false);

  useEffect(() => {
    if (!token || startedRef.current) return;
    startedRef.current = true;
    confirmSignup({ token }).then((result) => {
      if ('user' in result) {
        forgetPendingSignup();
        goToApp();
        return;
      }
      setState({ kind: 'confirmed', username: result.username, alreadyConfirmed: result.alreadyConfirmed });
    }).catch((err: unknown) => {
      const code = err instanceof ApiError ? err.code : '';
      if (code === ERROR_CODES.code_expired) setState({ kind: 'expired', resending: false, error: null });
      else if (code === ERROR_CODES.registration_not_found) setState({ kind: 'failed', title: 'Link inválido', message: describeApiError(err) });
      // a name or an address another account took meanwhile: the server's text says what to do
      else if (code === ERROR_CODES.username_taken || code === ERROR_CODES.email_taken) setState({ kind: 'failed', title: 'Não foi possível concluir o cadastro', message: (err as ApiError).message });
      else setState({ kind: 'failed', title: 'Não foi possível confirmar', message: describeApiError(err, 'Tente abrir o link de novo em alguns instantes.') });
    });
  }, [token]);

  async function resend() {
    if (!token) return;
    setState({ kind: 'expired', resending: true, error: null });
    try {
      const result = await resendSignupEmail(token);
      if ('confirmed' in result) setState({ kind: 'confirmed', username: result.username, alreadyConfirmed: true });
      else setState({ kind: 'resent', email: result.confirmation.email });
    } catch (err) {
      const taken = err instanceof ApiError && (err.code === ERROR_CODES.username_taken || err.code === ERROR_CODES.email_taken);
      setState({ kind: 'expired', resending: false, error: taken ? (err as ApiError).message : describeApiError(err, 'Não foi possível enviar o e-mail.') });
    }
  }

  return (
    <AuthBackdrop>
      <AuthCard>
        {state.kind === 'confirming' && (
          <div className="flex flex-col items-center gap-4" role="status">
            <CircleNotchIcon size={32} className="animate-spin text-text-muted" aria-hidden />
            <AuthHeading title="Confirmando seu e-mail…" />
          </div>
        )}
        {state.kind === 'confirmed' && (
          <>
            <div className="mb-5 flex justify-center text-green" aria-hidden>
              <CheckCircleIcon size={56} weight="fill" />
            </div>
            <AuthHeading
              title={state.alreadyConfirmed ? 'E-mail já confirmado' : 'E-mail confirmado'}
              subtitle={`A conta @${state.username} está pronta. Entre com seu usuário e senha. Se a tela de cadastro ainda estiver aberta, ela entra sozinha.`}
            />
            <Button type="button" size="lg" className="h-12 w-full rounded-xl text-body font-semibold" autoFocus onClick={goToApp}>Entrar</Button>
          </>
        )}
        {state.kind === 'expired' && (
          <>
            <AuthHeading title="O link expirou" subtitle="O link de confirmação vale por 24 horas. Peça um novo e-mail: seu cadastro continua guardado." />
            {state.error && <ErrorBanner className="mb-4">{state.error}</ErrorBanner>}
            <Button type="button" size="lg" className="h-12 w-full rounded-xl text-body font-semibold" disabled={state.resending} onClick={() => void resend()}>
              {state.resending && <CircleNotchIcon size={20} className="animate-spin" />}
              {state.resending ? 'Enviando…' : 'Enviar novo e-mail'}
            </Button>
          </>
        )}
        {state.kind === 'resent' && (
          <>
            <AuthHeading title="Enviamos um novo e-mail" subtitle={`Abra o link mais recente enviado para ${state.email} para concluir o cadastro.`} />
            <Button type="button" size="lg" className="h-12 w-full rounded-xl text-body font-semibold" onClick={goToApp}>Ir para a entrada</Button>
          </>
        )}
        {state.kind === 'failed' && (
          <>
            <AuthHeading title={state.title} subtitle={state.message} />
            <Button type="button" size="lg" className="h-12 w-full rounded-xl text-body font-semibold" onClick={goToApp}>Ir para a entrada</Button>
          </>
        )}
      </AuthCard>
    </AuthBackdrop>
  );
}
