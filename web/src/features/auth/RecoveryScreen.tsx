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
    if (!identifier.value) { setIdentifierError('Este campo é obrigatório.'); return; }
    setIdentifierError(undefined);
    setPending(true);
    try {
      await requestPasswordRecovery(identifier);
      setCode('');
      setStatus('idle');
      setStep('reset');
    } catch (err) {
      setMessage(describeApiError(err, 'Não foi possível enviar o código.'));
    }
    setPending(false);
  }

  async function submitReset(nextCode = code) {
    if (pending) return;
    if (nextCode.length !== 6) {
      setStatus('error');
      setMessage('Digite os 6 dígitos do código.');
      return;
    }
    if (password.length < MIN_PASSWORD_LEN) {
      setPasswordError(password ? 'Use pelo menos 8 caracteres.' : 'Este campo é obrigatório.');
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
        setMessage(describeApiError(err, 'Não foi possível redefinir a senha.'));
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
        <AuthHeading title="Senha alterada" subtitle="Pronto! Agora é só entrar com a senha nova." />
        <Button type="button" size="lg" className="h-12 w-full rounded-xl text-body font-semibold" autoFocus onClick={onBack}>
          Entrar
        </Button>
      </AuthCard>
    );
  }

  if (step === 'request') {
    return (
      <AuthCard>
        <AuthHeading title="Esqueceu sua senha?" subtitle="Informe o e-mail ou o nome de usuário da sua conta. Enviaremos um código para você criar uma senha nova." />
        <form noValidate onSubmit={requestCode} className="flex flex-col">
          <AuthField
            id="recoveryIdentifier"
            label="E-mail ou nome de usuário"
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
            {pending ? 'Enviando…' : 'Enviar código'}
          </Button>
        </form>
        <AuthLink className="mt-3" onClick={onBack}>Voltar para entrar</AuthLink>
      </AuthCard>
    );
  }

  return (
    <AuthCard>
      <AuthHeading
        title="Redefinir sua senha"
        subtitle={identifier.type === 'email' ? `Enviamos um código para ${identifier.value}. Ele expira em 30 minutos.` : 'Enviamos um código para o e-mail cadastrado nessa conta. Ele expira em 30 minutos.'}
      />
      <form noValidate onSubmit={(e) => { e.preventDefault(); void submitReset(); }} className="flex flex-col">
        <OTPInput
          className="self-center items-center text-center [&>label]:font-semibold [&>label]:text-text-strong"
          label="Código de recuperação"
          hint="Digite os 6 dígitos enviados para seu e-mail."
          errorMessage={message ?? 'Confira o código e tente novamente.'}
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
          aria-label="Código de recuperação"
        />
        <AuthField
          id="recoveryPassword"
          className="mt-5"
          label="Nova senha"
          required
          type={showPassword ? 'text' : 'password'}
          autoComplete="new-password"
          hint="Use pelo menos 8 caracteres."
          rightSlot={<PasswordToggle visible={showPassword} onToggle={() => setShowPassword((v) => !v)} />}
          value={password}
          onChange={setPassword}
          error={passwordError}
        />
        <Button type="submit" size="lg" className="mt-5 h-12 w-full rounded-xl text-body font-semibold" disabled={pending}>
          {pending && <CircleNotchIcon size={20} className="animate-spin" />}
          {pending ? 'Salvando…' : 'Alterar senha'}
        </Button>
      </form>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <AuthLink onClick={onBack}>Voltar para entrar</AuthLink>
        <AuthLink onClick={() => { setStep('request'); setStatus('idle'); setMessage(null); }}>Usar outro e-mail ou usuário</AuthLink>
      </div>
    </AuthCard>
  );
}
