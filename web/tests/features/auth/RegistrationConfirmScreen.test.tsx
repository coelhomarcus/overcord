import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RegistrationConfirmScreen } from '@/features/auth/RegistrationConfirmScreen';
import { ApiError } from '@/shared/api/api';

const api = vi.hoisted(() => ({ confirmSignup: vi.fn(), resendSignupEmail: vi.fn() }));
vi.mock('@/shared/api/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/api/api')>()),
  confirmSignup: (...args: unknown[]) => api.confirmSignup(...args),
  resendSignupEmail: (...args: unknown[]) => api.resendSignupEmail(...args),
}));

const TOKEN = 'B'.repeat(43);
const assign = vi.fn();

beforeEach(() => {
  api.confirmSignup.mockReset();
  api.resendSignupEmail.mockReset();
  assign.mockReset();
  vi.stubGlobal('location', { ...window.location, assign });
});
afterEach(() => vi.unstubAllGlobals());

describe('RegistrationConfirmScreen', () => {
  it('confirms at once and tells another browser to sign in', async () => {
    const user = userEvent.setup();
    api.confirmSignup.mockResolvedValue({ confirmed: true, username: 'ana', alreadyConfirmed: false });
    render(<RegistrationConfirmScreen hash={`#${TOKEN}`} />);
    expect(screen.getByRole('heading', { name: 'Confirmando seu e-mail…' })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'E-mail confirmado' })).toBeInTheDocument();
    expect(screen.getByText(/A conta @ana está pronta/)).toBeInTheDocument();
    expect(api.confirmSignup).toHaveBeenCalledWith({ token: TOKEN });
    await user.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(assign).toHaveBeenCalledWith('/');
  });

  it('goes straight into the app in the browser that signed up', async () => {
    api.confirmSignup.mockResolvedValue({ user: { id: 'u1', username: 'ana' } });
    render(<RegistrationConfirmScreen hash={`#${TOKEN}`} />);
    await vi.waitFor(() => expect(assign).toHaveBeenCalledWith('/'));
  });

  it('reads a used link as already confirmed', async () => {
    api.confirmSignup.mockResolvedValue({ confirmed: true, username: 'ana', alreadyConfirmed: true });
    render(<RegistrationConfirmScreen hash={`#${TOKEN}`} />);
    expect(await screen.findByRole('heading', { name: 'E-mail já confirmado' })).toBeInTheDocument();
  });

  it('sends a new email from an expired link', async () => {
    const user = userEvent.setup();
    api.confirmSignup.mockRejectedValue(new ApiError(400, 'code_expired', 'Este link expirou.'));
    api.resendSignupEmail.mockResolvedValue({ confirmation: { email: 'a***@example.com', username: 'ana', expired: false } });
    render(<RegistrationConfirmScreen hash={`#${TOKEN}`} />);
    await user.click(await screen.findByRole('button', { name: 'Enviar novo e-mail' }));
    expect(api.resendSignupEmail).toHaveBeenCalledWith(TOKEN);
    expect(await screen.findByRole('heading', { name: 'Enviamos um novo e-mail' })).toBeInTheDocument();
    expect(screen.getByText(/a\*\*\*@example.com/)).toBeInTheDocument();
  });

  it('explains a name taken meanwhile with the server\'s text', async () => {
    api.confirmSignup.mockRejectedValue(new ApiError(409, 'username_taken', 'Esse nome de usuário passou a ser usado por outra conta. Cadastre-se de novo com outro nome.'));
    render(<RegistrationConfirmScreen hash={`#${TOKEN}`} />);
    expect(await screen.findByText(/Cadastre-se de novo com outro nome/)).toBeInTheDocument();
  });

  it('refuses a cut link without asking the server', () => {
    render(<RegistrationConfirmScreen hash={`#${TOKEN.slice(2)}`} />);
    expect(screen.getByRole('heading', { name: 'Link inválido' })).toBeInTheDocument();
    expect(api.confirmSignup).not.toHaveBeenCalled();
  });

  it('confirms only once under StrictMode', async () => {
    api.confirmSignup.mockResolvedValue({ confirmed: true, username: 'ana', alreadyConfirmed: false });
    const { StrictMode } = await import('react');
    render(<StrictMode><RegistrationConfirmScreen hash={`#${TOKEN}`} /></StrictMode>);
    await screen.findByRole('heading', { name: 'E-mail confirmado' });
    expect(api.confirmSignup).toHaveBeenCalledTimes(1);
  });
});
