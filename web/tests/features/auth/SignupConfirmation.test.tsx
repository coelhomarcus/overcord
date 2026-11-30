import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AuthScreen } from '@/features/auth/AuthScreen';
import { hasPendingSignup, rememberPendingSignup } from '@/features/auth/pendingSignup';
import { ApiError, type PendingSignup } from '@/shared/api/api';

const auth = vi.hoisted(() => ({ login: vi.fn(), register: vi.fn(), confirmSignupCode: vi.fn(), checkSignup: vi.fn() }));
vi.mock('@/state/AuthContext', () => ({
  useAuth: () => ({ ...auth, accountNotice: null }),
}));

const api = vi.hoisted(() => ({ resendSignupEmail: vi.fn() }));
vi.mock('@/shared/api/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/api/api')>()),
  resendSignupEmail: (...args: unknown[]) => api.resendSignupEmail(...args),
}));

vi.mock('@/features/desktopApp/desktopDownloads', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/desktopApp/desktopDownloads')>()),
  fetchDesktopDownloads: () => new Promise(() => {}),
}));

const WAITING: PendingSignup = { email: 'ana@example.com', username: 'ana', expired: false, emailSent: true, resendAfterSec: 0 };

beforeEach(() => {
  for (const fn of Object.values(auth)) fn.mockReset();
  api.resendSignupEmail.mockReset();
  auth.checkSignup.mockResolvedValue(WAITING);
  window.localStorage.clear();
});

async function signUp(user: ReturnType<typeof userEvent.setup>, pending: PendingSignup = WAITING) {
  auth.register.mockResolvedValue(pending);
  render(<AuthScreen />);
  await user.click(screen.getByRole('button', { name: 'Registre-se' }));
  await user.type(screen.getByLabelText('E-mail'), 'ana@example.com');
  await user.type(screen.getByLabelText('Nome de usuário'), 'ana');
  await user.type(screen.getByLabelText('Senha'), 'long password');
  await user.type(screen.getByLabelText('Código de convite'), 'invite');
  await user.click(screen.getByRole('button', { name: 'Criar conta' }));
  expect(await screen.findByRole('heading', { name: 'Confirme seu e-mail' })).toBeInTheDocument();
}

describe('confirming the email of a new account', () => {
  it('waits for the emailed code after the form, names the address, and confirms with the code', async () => {
    const user = userEvent.setup();
    auth.confirmSignupCode.mockResolvedValue(undefined);
    await signUp(user);
    expect(screen.getByText(/Enviamos um código e um link para ana@example.com/)).toBeInTheDocument();
    expect(hasPendingSignup()).toBe(true);
    await user.type(screen.getByLabelText('Código de confirmação'), '123456');
    await waitFor(() => expect(auth.confirmSignupCode).toHaveBeenCalledWith('123456'));
    await waitFor(() => expect(hasPendingSignup()).toBe(false));
  });

  it('shows a wrong code under the field and keeps waiting', async () => {
    const user = userEvent.setup();
    auth.confirmSignupCode.mockRejectedValue(new ApiError(400, 'invalid_code', 'Código inválido.'));
    await signUp(user);
    await user.type(screen.getByLabelText('Código de confirmação'), '000000');
    expect(await screen.findByText('Código inválido.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Confirme seu e-mail' })).toBeInTheDocument();
  });

  it('goes back to the filled form to correct a mistyped address', async () => {
    const user = userEvent.setup();
    await signUp(user);
    await user.click(screen.getByRole('button', { name: 'Corrigir e-mail' }));
    expect(screen.getByRole('heading', { name: 'Criar uma conta' })).toBeInTheDocument();
    expect(screen.getByLabelText('E-mail')).toHaveValue('ana@example.com');
    expect(screen.getByLabelText('Nome de usuário')).toHaveValue('ana');
  });

  it('says when the email could not be sent and resends it', async () => {
    const user = userEvent.setup();
    api.resendSignupEmail.mockResolvedValue({ confirmation: { ...WAITING, resendAfterSec: 30 } });
    await signUp(user, { ...WAITING, emailSent: false, sendFailure: 'failed', resendAfterSec: 0 });
    expect(screen.getByText(/Não conseguimos enviar o e-mail agora. Seu cadastro está guardado/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Reenviar e-mail' }));
    expect(api.resendSignupEmail).toHaveBeenCalledWith();
    expect(await screen.findByRole('button', { name: 'E-mail reenviado' })).toBeDisabled();
    expect(screen.queryByText(/Não conseguimos enviar/)).not.toBeInTheDocument();
  });

  it('counts down before another resend', async () => {
    const user = userEvent.setup();
    await signUp(user, { ...WAITING, resendAfterSec: 30 });
    expect(screen.getByRole('button', { name: 'Reenviar em 30 s' })).toBeDisabled();
  });

  it('shows a refused resend, such as the per-address limit', async () => {
    const user = userEvent.setup();
    api.resendSignupEmail.mockRejectedValue(new ApiError(429, 'rate_limited', 'Muitos e-mails enviados para esse endereço. Tente novamente mais tarde.'));
    await signUp(user);
    await user.click(screen.getByRole('button', { name: 'Reenviar e-mail' }));
    expect(await screen.findByText('Muitas solicitações. Tente novamente mais tarde.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Reenviar em \d+ s/ })).toBeDisabled();
  });

  it('turns an expired code into a request for a new email', async () => {
    const user = userEvent.setup();
    auth.confirmSignupCode.mockRejectedValue(new ApiError(400, 'code_expired', 'Código expirado.'));
    api.resendSignupEmail.mockResolvedValue({ confirmation: { ...WAITING, email: 'a***@example.com' } });
    await signUp(user);
    await user.type(screen.getByLabelText('Código de confirmação'), '123456');
    await user.click(await screen.findByRole('button', { name: 'Enviar novo e-mail' }));
    expect(api.resendSignupEmail).toHaveBeenCalled();
    expect(await screen.findByLabelText('Código de confirmação')).toBeInTheDocument();
  });

  it('shows the server\'s text when the username was taken meanwhile', async () => {
    const user = userEvent.setup();
    auth.confirmSignupCode.mockRejectedValue(new ApiError(409, 'username_taken', 'Esse nome de usuário passou a ser usado por outra conta. Cadastre-se de novo com outro nome.'));
    await signUp(user);
    await user.type(screen.getByLabelText('Código de confirmação'), '123456');
    expect(await screen.findByText(/passou a ser usado por outra conta/)).toBeInTheDocument();
  });

  it('notices a confirmation made on another device when the tab comes back to focus', async () => {
    const user = userEvent.setup();
    await signUp(user);
    auth.checkSignup.mockResolvedValue('signedIn');
    await act(async () => { fireEvent.focus(window); });
    await waitFor(() => expect(hasPendingSignup()).toBe(false));
  });

  it('says so when the sign-up no longer exists, and points to signing in', async () => {
    const user = userEvent.setup();
    await signUp(user);
    auth.checkSignup.mockResolvedValue(null);
    await act(async () => { fireEvent.focus(window); });
    expect(await screen.findByRole('heading', { name: 'Cadastro não encontrado' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Ir para a entrada' }));
    expect(screen.getByRole('heading', { name: 'Boas-vindas de volta!' })).toBeInTheDocument();
  });

  it('opens the waiting screen when the password of an unconfirmed sign-up is used to sign in', async () => {
    const user = userEvent.setup();
    auth.login.mockRejectedValue(new ApiError(403, 'email_unconfirmed', 'Confirme seu e-mail para entrar.'));
    auth.checkSignup.mockResolvedValue({ email: 'a***@example.com', username: 'ana', expired: false });
    render(<AuthScreen />);
    await user.type(screen.getByLabelText('Nome de usuário'), 'ana');
    await user.type(screen.getByLabelText('Senha'), 'long password');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(await screen.findByRole('heading', { name: 'Confirme seu e-mail' })).toBeInTheDocument();
    expect(screen.getByText(/a\*\*\*@example.com/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Corrigir e-mail' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Voltar para entrar' }));
    expect(screen.getByRole('heading', { name: 'Boas-vindas de volta!' })).toBeInTheDocument();
  });

  it('comes back to the waiting screen after a reload, and asks nothing when no sign-up was started', async () => {
    const { unmount } = render(<AuthScreen />);
    expect(auth.checkSignup).not.toHaveBeenCalled();
    unmount();

    rememberPendingSignup();
    render(<AuthScreen />);
    expect(await screen.findByRole('heading', { name: 'Confirme seu e-mail' })).toBeInTheDocument();
  });

  it('forgets a stale flag when the server holds no sign-up', async () => {
    rememberPendingSignup();
    auth.checkSignup.mockResolvedValue(null);
    render(<AuthScreen />);
    await waitFor(() => expect(hasPendingSignup()).toBe(false));
    expect(screen.getByRole('heading', { name: 'Boas-vindas de volta!' })).toBeInTheDocument();
  });
});
