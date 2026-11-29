import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EmailChangeUndoScreen } from '@/features/auth/EmailChangeUndoScreen';
import { undoTokenOf } from '@/features/auth/credentialRules';
import { ApiError } from '@/shared/api/api';

const api = vi.hoisted(() => ({ undoEmailChange: vi.fn() }));
vi.mock('@/shared/api/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/api/api')>()),
  undoEmailChange: (...args: unknown[]) => api.undoEmailChange(...args),
}));

const TOKEN = 'A'.repeat(43);

beforeEach(() => {
  api.undoEmailChange.mockReset();
});

describe('EmailChangeUndoScreen', () => {
  it('reads the token from the fragment only when it is whole', () => {
    expect(undoTokenOf(`#${TOKEN}`)).toBe(TOKEN);
    expect(undoTokenOf(`#${TOKEN.slice(1)}`)).toBeNull();
    expect(undoTokenOf('')).toBeNull();
  });

  it('undoes the change with a new password and says how to sign in', async () => {
    const user = userEvent.setup();
    api.undoEmailChange.mockResolvedValue({ username: 'ana' });
    render(<EmailChangeUndoScreen hash={`#${TOKEN}`} />);
    expect(screen.getByRole('heading', { name: 'Desfazer troca de e-mail' })).toBeInTheDocument();
    await user.type(screen.getByLabelText('Nova senha'), 'uma senha nova');
    await user.click(screen.getByRole('button', { name: 'Desfazer troca' }));
    expect(api.undoEmailChange).toHaveBeenCalledWith(TOKEN, 'uma senha nova');
    expect(await screen.findByRole('heading', { name: 'E-mail restaurado' })).toBeInTheDocument();
    expect(screen.getByText(/A conta @ana voltou para este e-mail/)).toBeInTheDocument();
  });

  it('asks for a password of at least 8 characters before calling the server', async () => {
    const user = userEvent.setup();
    render(<EmailChangeUndoScreen hash={`#${TOKEN}`} />);
    await user.type(screen.getByLabelText('Nova senha'), 'curta');
    await user.click(screen.getByRole('button', { name: 'Desfazer troca' }));
    expect(screen.getByLabelText('Nova senha')).toHaveAttribute('aria-invalid', 'true');
    expect(api.undoEmailChange).not.toHaveBeenCalled();
  });

  it('puts a breached password under the field and an expired link in a banner', async () => {
    const user = userEvent.setup();
    api.undoEmailChange.mockRejectedValueOnce(new ApiError(400, 'breached_password', 'Senha vazada.'));
    render(<EmailChangeUndoScreen hash={`#${TOKEN}`} />);
    await user.type(screen.getByLabelText('Nova senha'), 'password123');
    await user.click(screen.getByRole('button', { name: 'Desfazer troca' }));
    expect(await screen.findByText(/Essa senha apareceu em vazamentos/)).toBeInTheDocument();
    expect(screen.getByLabelText('Nova senha')).toHaveAttribute('aria-invalid', 'true');

    api.undoEmailChange.mockRejectedValueOnce(new ApiError(400, 'undo_link_invalid', 'Este link expirou ou já foi usado.'));
    await user.click(screen.getByRole('button', { name: 'Desfazer troca' }));
    expect(await screen.findByText(/Este link expirou ou já foi usado/)).toBeInTheDocument();
  });

  it('explains a broken link instead of showing the form', () => {
    render(<EmailChangeUndoScreen hash="#curto" />);
    expect(screen.getByRole('heading', { name: 'Link inválido' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Nova senha')).not.toBeInTheDocument();
  });
});
