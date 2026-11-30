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
      setPasswordError(password ? 'Use pelo menos 8 caracteres.' : 'Este campo é obrigatório.');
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
      else setMessage(describeApiError(err, 'Não foi possível desfazer a troca.'));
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
          <AuthHeading title="E-mail restaurado" subtitle={`A conta @${username} voltou para este e-mail e todos os dispositivos foram desconectados. Entre com a senha nova.`} />
          <Button type="button" size="lg" className="h-12 w-full rounded-xl text-body font-semibold" autoFocus onClick={signIn}>Entrar</Button>
        </AuthCard>
      </AuthBackdrop>
    );
  }

  if (!token) {
    return (
      <AuthBackdrop>
        <AuthCard>
          <AuthHeading title="Link inválido" subtitle="Abra o link completo do e-mail que avisou sobre a troca. Se ele não funcionar, recupere a conta com &quot;Esqueceu sua senha?&quot; na tela de entrada." />
          <Button type="button" size="lg" className="h-12 w-full rounded-xl text-body font-semibold" onClick={signIn}>Ir para a entrada</Button>
        </AuthCard>
      </AuthBackdrop>
    );
  }

  return (
    <AuthBackdrop>
      <AuthCard>
        <AuthHeading
          title="Desfazer troca de e-mail"
          subtitle="A conta volta para este e-mail e todos os dispositivos são desconectados. Crie uma senha nova: quem trocou o e-mail sabia a anterior."
        />
        <form noValidate onSubmit={submit} className="flex flex-col">
          <AuthField
            id="emailUndoPassword"
            label="Nova senha"
            required
            autoFocus
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            hint="Use pelo menos 8 caracteres."
            rightSlot={<PasswordToggle visible={showPassword} onToggle={() => setShowPassword((v) => !v)} />}
            value={password}
            onChange={setPassword}
            error={passwordError}
          />
          {message && <ErrorBanner className="mt-4">{message}</ErrorBanner>}
          <Button type="submit" size="lg" className="mt-5 h-12 w-full rounded-xl text-body font-semibold" disabled={pending}>
            {pending && <CircleNotchIcon size={20} className="animate-spin" />}
            {pending ? 'Desfazendo…' : 'Desfazer troca'}
          </Button>
        </form>
      </AuthCard>
    </AuthBackdrop>
  );
}
