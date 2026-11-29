import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AuthScreen } from '@/features/auth/AuthScreen';
import { ApiError } from '@/shared/api/api';

const login = vi.fn();
const completeLogin = vi.fn();
const resendLoginCode = vi.fn();

vi.mock('@/state/AuthContext', () => ({
  useAuth: () => ({ login, completeLogin, register: vi.fn() }),
}));

vi.mock('@/features/desktopApp/desktopDownloads', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/desktopApp/desktopDownloads')>()),
  fetchDesktopDownloads: () => new Promise(() => {}),
}));

vi.mock('@/shared/api/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/api/api')>()),
  resendLoginCode: (...args: unknown[]) => resendLoginCode(...args),
}));

const CHALLENGE = { challenge: 'c'.repeat(43), email: 'a***@example.com' };

async function signIn(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText('Nome de usuário'), 'ana');
  await user.type(screen.getByLabelText('Senha', { exact: true }), 'secret password');
  await user.click(screen.getByRole('button', { name: 'Entrar' }));
}

beforeEach(() => {
  login.mockReset();
  completeLogin.mockReset();
  resendLoginCode.mockReset();
  login.mockResolvedValue(CHALLENGE);
});

describe('AuthScreen with two-step login', () => {
  it('asks for the emailed code after the password and finishes with it', async () => {
    const user = userEvent.setup();
    completeLogin.mockResolvedValue(undefined);
    render(<AuthScreen />);
    await signIn(user);

    expect(await screen.findByText('Enviamos um código para a***@example.com. Ele expira em 10 minutos.')).toBeInTheDocument();
    await user.type(screen.getByLabelText('Código de verificação'), '123456');
    await waitFor(() => expect(completeLogin).toHaveBeenCalledWith(CHALLENGE.challenge, '123456'));
  });

  it('says why a new browser is asked for a code on an account without two-step login', async () => {
    const user = userEvent.setup();
    login.mockResolvedValue({ ...CHALLENGE, reason: 'new_browser' });
    completeLogin.mockResolvedValue(undefined);
    render(<AuthScreen />);
    await signIn(user);

    expect(await screen.findByRole('heading', { name: 'Confirme que é você' })).toBeInTheDocument();
    expect(screen.getByText('Este navegador ainda não entrou na sua conta. Para confirmar que é você, enviamos um código para a***@example.com. Ele expira em 10 minutos.')).toBeInTheDocument();
    await user.type(screen.getByLabelText('Código de verificação'), '123456');
    await waitFor(() => expect(completeLogin).toHaveBeenCalledWith(CHALLENGE.challenge, '123456'));
  });

  it('shows a wrong code and can send a new one', async () => {
    const user = userEvent.setup();
    completeLogin.mockRejectedValue(new ApiError(400, 'invalid_code', 'Código inválido.'));
    resendLoginCode.mockResolvedValue({ ok: true });
    render(<AuthScreen />);
    await signIn(user);
    await user.type(await screen.findByLabelText('Código de verificação'), '000000');
    expect(await screen.findByText('Código inválido.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Reenviar código' }));
    expect(resendLoginCode).toHaveBeenCalledWith(CHALLENGE.challenge);
    expect(await screen.findByRole('button', { name: 'Código reenviado' })).toBeInTheDocument();
  });

  it('goes back to the password when the login expired', async () => {
    const user = userEvent.setup();
    completeLogin.mockRejectedValue(new ApiError(400, 'login_expired', 'O login expirou.'));
    render(<AuthScreen />);
    await signIn(user);
    await user.type(await screen.findByLabelText('Código de verificação'), '123456');
    expect(await screen.findByText('O login expirou. Entre com sua senha de novo.')).toBeInTheDocument();
    expect(screen.getByLabelText('Senha', { exact: true })).toHaveValue('');
  });

  it('asks for every digit when confirmed with a short code', async () => {
    const user = userEvent.setup();
    render(<AuthScreen />);
    await signIn(user);
    await user.type(await screen.findByLabelText('Código de verificação'), '123');
    await user.click(screen.getByRole('button', { name: 'Confirmar' }));
    expect(screen.getByText('Digite os 6 dígitos do código.')).toBeInTheDocument();
    expect(completeLogin).not.toHaveBeenCalled();
  });

  it('a login without two-step goes straight in', async () => {
    const user = userEvent.setup();
    login.mockResolvedValue(null);
    render(<AuthScreen />);
    await signIn(user);
    await waitFor(() => expect(login).toHaveBeenCalled());
    expect(screen.queryByLabelText('Código de verificação')).not.toBeInTheDocument();
  });
});

describe('AuthScreen with an authenticator app', () => {
  const APP_CHALLENGE = { challenge: 'd'.repeat(43), method: 'authenticator' as const };

  it('asks for the app code, never offers to resend, and finishes with it', async () => {
    const user = userEvent.setup();
    login.mockResolvedValue(APP_CHALLENGE);
    completeLogin.mockResolvedValue(undefined);
    render(<AuthScreen />);
    await signIn(user);

    expect(await screen.findByText(/Abra seu app autenticador/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reenviar código' })).not.toBeInTheDocument();
    await user.type(screen.getByLabelText('Código de verificação'), '654321');
    await waitFor(() => expect(completeLogin).toHaveBeenCalledWith(APP_CHALLENGE.challenge, '654321'));
  });

  it('takes a recovery code instead, as typed', async () => {
    const user = userEvent.setup();
    login.mockResolvedValue(APP_CHALLENGE);
    completeLogin.mockResolvedValue(undefined);
    render(<AuthScreen />);
    await signIn(user);

    await user.click(await screen.findByRole('button', { name: 'Usar um código de recuperação' }));
    await user.type(screen.getByLabelText('Código de recuperação'), 'abcde-fghjk');
    await user.click(screen.getByRole('button', { name: 'Confirmar' }));
    await waitFor(() => expect(completeLogin).toHaveBeenCalledWith(APP_CHALLENGE.challenge, 'abcde-fghjk'));
    await user.click(screen.getByRole('button', { name: 'Usar o app autenticador' }));
    expect(screen.getByLabelText('Código de verificação')).toBeInTheDocument();
  });
});
