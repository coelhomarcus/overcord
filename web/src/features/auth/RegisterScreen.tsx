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
import { emailProblem, MAX_EMAIL_LEN, MAX_USERNAME_LEN, passwordProblem, usernameProblem } from './credentialRules';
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
  const { email, username, password, code } = draft;
  const [showPassword, setShowPassword] = useState(false);
  // a field's required or server error, until the field is changed
  const [fieldErrors, setFieldErrors] = useState<RegisterFieldErrors>({});
  // the fields left at least once (or all of them, once the form was sent): their rules then apply in full
  const [left, setLeft] = useState<Partial<Record<keyof RegisterDraft, boolean>>>({});
  const field = (name: keyof RegisterDraft) => (value: string) => {
    onDraftChange({ ...draft, [name]: value });
    if (fieldErrors[name]) setFieldErrors({ ...fieldErrors, [name]: undefined });
  };
  const leave = (name: keyof RegisterDraft) => () => { if (!left[name]) setLeft({ ...left, [name]: true }); };
  // checked on every keystroke: a character the rules refuse shows at once, and sending waits until it is gone
  const ruleErrors: RegisterFieldErrors = {
    username: usernameProblem(username, left.username === true) ?? undefined,
    email: emailProblem(email, left.email === true) ?? undefined,
    password: passwordProblem(password, left.password === true) ?? undefined,
  };
  const blocked = Object.values(ruleErrors).some(Boolean);
  const errorOf = (name: keyof RegisterFieldErrors) => ruleErrors[name] ?? fieldErrors[name];
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (pending) return;
    const required = 'Este campo é obrigatório.';
    const missing: RegisterFieldErrors = {
      username: username.trim() ? undefined : required,
      email: email.trim() ? undefined : required,
      password: password ? undefined : required,
      code: code.trim() ? undefined : required,
    };
    setFieldErrors(missing);
    setLeft({ username: true, email: true, password: true, code: true });
    setFormError(null);
    const broken = usernameProblem(username, true) || emailProblem(email, true) || passwordProblem(password, true);
    if (Object.values(missing).some(Boolean) || broken) return;
    setPending(true);
    try {
      const signup = await register({ username, email, password, code });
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
      <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
        <AuthField
          id="registerUsername"
          label="Nome de usuário"
          required
          autoFocus
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={MAX_USERNAME_LEN}
          hint="Use de 3 a 20 caracteres: letras, números, underlines _, pontos ou hífens."
          value={username}
          onChange={field('username')}
          onBlur={leave('username')}
          error={errorOf('username')}
        />
        <AuthField
          id="registerEmail"
          label="E-mail"
          required
          type="email"
          autoComplete="email"
          maxLength={MAX_EMAIL_LEN}
          value={email}
          onChange={field('email')}
          onBlur={leave('email')}
          error={errorOf('email')}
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
          onBlur={leave('password')}
          error={errorOf('password')}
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
          error={errorOf('code')}
        />
        {formError && <ErrorBanner>{formError}</ErrorBanner>}
        {/* blocked while a field breaks a rule: its message, under it, says what to fix */}
        <Button type="submit" size="lg" className="h-12 w-full rounded-xl text-body font-semibold" disabled={pending || blocked}>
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
