import { CircleNotchIcon } from '@/shared/ui/icons';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { useAuth } from '@/state/AuthContext';
import { ApiError, type PendingSignup } from '@/shared/api/api';
import { ErrorBanner } from '@/shared/ErrorBanner';
import { Button } from '@/shared/ui/primitives/button';
import { ERROR_CODES } from '@/shared/api/errorCodes';
import { AuthField } from './AuthField';
import { AuthCard, AuthHeading, AuthLink, PasswordToggle } from './AuthLayout';
import { MAX_DISPLAY_NAME_LEN } from '@/shared/lib/displayName';
import { MAX_EMAIL_LEN, MAX_USERNAME_LEN } from './credentialRules';
import type { RegisterDraft } from './registerDraft';

interface RegisterFieldErrors {
  email?: string;
  username?: string;
  password?: string;
  code?: string;
}

/** Which field a refusal from the server belongs under; anything else is the form's. */
function fieldOfError(code: string): keyof RegisterFieldErrors | null {
  if (code === ERROR_CODES.username_taken || code === ERROR_CODES.invalid_username) return 'username';
  if (code === ERROR_CODES.email_taken || code === ERROR_CODES.invalid_email) return 'email';
  if (code === ERROR_CODES.weak_password || code === ERROR_CODES.breached_password || code === ERROR_CODES.password_mismatch) return 'password';
  if (code === ERROR_CODES.invalid_code) return 'code';
  return null;
}

export function RegisterScreen({ draft, onDraftChange, onLogin, onPendingSignup }: {
  draft: RegisterDraft;
  onDraftChange: (draft: RegisterDraft) => void;
  onLogin: () => void;
  /** the server waits for the email to be confirmed before the account exists */
  onPendingSignup: (signup: PendingSignup) => void;
}) {
  const { register } = useAuth();
  const { email, displayName, username, password, code } = draft;
  const field = (name: keyof RegisterDraft) => (value: string) => onDraftChange({ ...draft, [name]: value });
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<RegisterFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (pending) return;
    const required = 'Este campo é obrigatório.';
    const missing: RegisterFieldErrors = {
      email: email.trim() ? undefined : required,
      username: username.trim() ? undefined : required,
      password: password ? undefined : required,
      code: code.trim() ? undefined : required,
    };
    setFieldErrors(missing);
    setFormError(null);
    if (Object.values(missing).some(Boolean)) return;
    setPending(true);
    try {
      const signup = await register({ username, displayName, email, password, code });
      if (signup) {
        setPending(false);
        onPendingSignup(signup);
        return;
      }
    } catch (err) {
      const field = err instanceof ApiError ? fieldOfError(err.code) : null;
      if (field) setFieldErrors({ [field]: (err as ApiError).message });
      else setFormError(err instanceof ApiError ? err.message : 'Não foi possível criar a conta.');
    }
    setPending(false);
  }

  return (
    <AuthCard>
      <AuthHeading title="Criar uma conta" subtitle="É rapidinho, e a turma já está te esperando." />
      <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
        <AuthField
          id="registerEmail"
          label="E-mail"
          required
          autoFocus
          type="email"
          autoComplete="email"
          maxLength={MAX_EMAIL_LEN}
          value={email}
          onChange={field('email')}
          error={fieldErrors.email}
        />
        <AuthField
          id="registerDisplayName"
          label="Nome exibido"
          autoComplete="nickname"
          maxLength={MAX_DISPLAY_NAME_LEN}
          hint="É assim que os outros veem você. Você pode usar caracteres especiais e emoji."
          value={displayName}
          onChange={field('displayName')}
        />
        <AuthField
          id="registerUsername"
          label="Nome de usuário"
          required
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={MAX_USERNAME_LEN}
          hint="Use de 3 a 20 caracteres: letras, números, underlines _, pontos ou hífens."
          value={username}
          onChange={field('username')}
          error={fieldErrors.username}
        />
        <AuthField
          id="registerPassword"
          label="Senha"
          required
          type={showPassword ? 'text' : 'password'}
          autoComplete="new-password"
          hint="Use pelo menos 8 caracteres."
          rightSlot={<PasswordToggle visible={showPassword} onToggle={() => setShowPassword((v) => !v)} />}
          value={password}
          onChange={field('password')}
          error={fieldErrors.password}
        />
        <AuthField
          id="registerCode"
          label="Código de convite"
          required
          autoComplete="off"
          spellCheck={false}
          hint="Peça o código a quem te convidou para o Overcord."
          value={code}
          onChange={field('code')}
          error={fieldErrors.code}
        />
        {formError && <ErrorBanner>{formError}</ErrorBanner>}
        <Button type="submit" size="lg" className="h-12 w-full rounded-xl text-body font-semibold" disabled={pending}>
          {pending && <CircleNotchIcon size={20} className="animate-spin" />}
          {pending ? 'Criando conta…' : 'Criar conta'}
        </Button>
      </form>
      <p className="mt-4 text-center">
        <AuthLink onClick={onLogin}>Já tem uma conta? Entre aqui</AuthLink>
      </p>
    </AuthCard>
  );
}
