import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderAdmin } from './adminFixture';
import { SupportDetailPage } from '@/features/admin/SupportDetailPage';
import { SupportPage } from '@/features/admin/SupportPage';
import * as adminApi from '@/features/admin/adminApi';

vi.mock('@/features/admin/adminApi');
const mocked = vi.mocked(adminApi);

const row = (over: Partial<adminApi.AdminSupportRow> = {}): adminApi.AdminSupportRow => ({
  id: 't1', category: 'account', subject: 'Não recebo o código', status: 'open', author: 'ana', authorId: 'u1',
  messageCount: 1, lastFromTeam: false, lastMessageAt: '2026-11-20T12:00:00.000Z', createdAt: '2026-11-20T12:00:00.000Z', ...over,
});
const detail = (over: Partial<adminApi.AdminSupportRow> = {}): adminApi.AdminSupportDetail => ({
  ticket: row(over),
  messages: [{ id: 'm1', fromTeam: false, author: 'ana', body: 'O código de duas etapas não chega.', createdAt: '2026-11-20T12:00:00.000Z' }],
  history: [],
});

beforeEach(() => {
  vi.clearAllMocks();
  mocked.replyToSupportTicket.mockResolvedValue({ ok: true });
  mocked.setSupportTicketStatus.mockResolvedValue({ ok: true });
});

describe('support queue', () => {
  it('lists the open tickets with who opened them and who wrote last', async () => {
    mocked.fetchAdminSupportList.mockResolvedValue({ items: [row()], nextCursor: null });
    renderAdmin(<SupportPage />, { path: '/admin/support', pattern: '/admin/support' });
    expect(await screen.findByText('Não recebo o código')).toBeInTheDocument();
    expect(screen.getByText('@ana')).toBeInTheDocument();
    expect(screen.getAllByText('Do usuário · 1 mensagem').length).toBeGreaterThan(0);
    expect(mocked.fetchAdminSupportList).toHaveBeenCalledWith({ status: 'open', category: undefined }, null);
  });
});

describe('support ticket', () => {
  it('answers, handing the ticket to its author by default', async () => {
    const u = userEvent.setup();
    mocked.fetchAdminSupportTicket.mockResolvedValue(detail());
    renderAdmin(<SupportDetailPage />, { path: '/admin/support/t1', pattern: '/admin/support/:id' });
    const conversation = await screen.findByRole('list', { name: 'Mensagens' });
    expect(within(conversation).getByText('O código de duas etapas não chega.')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /Aguardando usuário/ })).toBeChecked();
    await u.type(screen.getByLabelText('Resposta'), 'Confira a caixa de spam.');
    await u.click(screen.getByRole('button', { name: 'Responder e avisar' }));
    await waitFor(() => expect(mocked.replyToSupportTicket).toHaveBeenCalledWith('t1', { body: 'Confira a caixa de spam.', status: 'waiting_user' }));
    expect(await screen.findByText('Resposta enviada. A pessoa já pode ver.')).toBeInTheDocument();
  });

  it('changes only the status without writing', async () => {
    const u = userEvent.setup();
    mocked.fetchAdminSupportTicket.mockResolvedValue(detail({ status: 'waiting_user' }));
    renderAdmin(<SupportDetailPage />, { path: '/admin/support/t1', pattern: '/admin/support/:id' });
    const statusOnly = await screen.findByRole('button', { name: 'Só mudar a situação' });
    expect(statusOnly).toBeDisabled();
    await u.click(screen.getByRole('radio', { name: /Resolvido/ }));
    await u.click(statusOnly);
    await waitFor(() => expect(mocked.setSupportTicketStatus).toHaveBeenCalledWith('t1', 'resolved'));
    expect(mocked.replyToSupportTicket).not.toHaveBeenCalled();
  });
});
