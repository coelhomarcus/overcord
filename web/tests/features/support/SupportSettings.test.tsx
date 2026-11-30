import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { renderWithRoom } from '@tests/fixtures/roomContextFixture';
import { SupportSettings } from '@/features/support/SupportSettings';
import { SupportButton } from '@/features/support/SupportButton';
import type { OwnTicket, TicketConversation } from '@/features/support/mySupport';
import * as api from '@/shared/api/api';

vi.mock('@/shared/api/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/api/api')>()),
  apiFetch: vi.fn(),
}));
const apiFetch = vi.mocked(api.apiFetch);

const answered: OwnTicket = {
  id: 't1', category: 'account', subject: 'Não recebo o código', status: 'waiting_user',
  createdAt: '2026-11-18T12:00:00.000Z', lastMessageAt: '2026-11-20T12:00:00.000Z', unseen: true,
};
const waiting: OwnTicket = {
  id: 't2', category: 'question', subject: 'Como criar um servidor?', status: 'open',
  createdAt: '2026-11-10T12:00:00.000Z', lastMessageAt: '2026-11-10T12:00:00.000Z', unseen: false,
};
const conversation: TicketConversation = {
  ticket: answered,
  messages: [
    { id: 'm1', fromTeam: false, body: 'O código de duas etapas não chega no meu e-mail.', createdAt: '2026-11-18T12:00:00.000Z' },
    { id: 'm2', fromTeam: true, body: 'Confira a caixa de spam e tente de novo.', createdAt: '2026-11-20T12:00:00.000Z' },
  ],
};

function serve(items: OwnTicket[], options: { failReply?: boolean } = {}) {
  apiFetch.mockImplementation(async (path, init) => {
    if (path === '/api/support/tickets' && !init?.method) return { items } as never;
    if (path === '/api/support/tickets/t1' && !init?.method) return conversation as never;
    if (path === '/api/support/tickets/t1/seen') return { ok: true } as never;
    if (path === '/api/support/tickets/t1/messages') {
      if (options.failReply) throw new api.ApiError(429, 'rate_limited', 'rate_limited');
      const { body } = JSON.parse(String(init?.body)) as { body: string };
      return { message: { id: 'm3', fromTeam: false, body, createdAt: '2026-11-21T12:00:00.000Z' } } as never;
    }
    if (path === '/api/support/tickets' && init?.method === 'POST') {
      const body = JSON.parse(String(init.body)) as { category: OwnTicket['category']; subject: string; body: string };
      return { ticket: { ...waiting, id: 'new', category: body.category, subject: body.subject } } as never;
    }
    if (path === '/api/support/tickets/new') {
      return { ticket: { ...waiting, id: 'new', subject: 'Áudio cai' }, messages: [{ id: 'n1', fromTeam: false, body: 'O áudio cai ao trocar de aba.', createdAt: waiting.createdAt }] } as never;
    }
    throw new Error(`unexpected ${path}`);
  });
}

const renderSupport = () => renderWithRoom(<MemoryRouter><SupportSettings /></MemoryRouter>);

beforeEach(() => { apiFetch.mockReset(); });

describe('SupportSettings', () => {
  it('lists the tickets with their status and opens one, reading the team answer and marking it read', async () => {
    serve([answered, waiting]);
    const user = userEvent.setup();
    renderSupport();
    const list = await screen.findByRole('list', { name: 'Seus tickets' });
    expect(within(list).getByText('Aguardando você')).toBeInTheDocument();
    expect(within(list).getByText('Aberto')).toBeInTheDocument();
    expect(within(list).getByText('Nova resposta')).toBeInTheDocument();

    await user.click(within(list).getByRole('button', { name: /Não recebo o código/ }));
    expect(await screen.findByText('Confira a caixa de spam e tente de novo.')).toBeInTheDocument();
    expect(screen.getByText('Equipe Overcord')).toBeInTheDocument();
    await waitFor(() => expect(apiFetch).toHaveBeenCalledWith('/api/support/tickets/t1/seen', { method: 'POST' }));
  });

  it('answers in the conversation at once, and gives the text back when the server refuses it', async () => {
    serve([answered], { failReply: true });
    const user = userEvent.setup();
    renderSupport();
    await user.click(await screen.findByRole('button', { name: /Não recebo o código/ }));
    await user.type(await screen.findByLabelText('Responder'), 'Ainda não chegou.');
    await user.click(screen.getByRole('button', { name: 'Enviar resposta' }));

    expect(await screen.findByText('Você mandou muitas mensagens seguidas. Tente de novo mais tarde.')).toBeInTheDocument();
    const messages = screen.getByRole('list', { name: 'Mensagens' });
    expect(within(messages).queryByText('Ainda não chegou.')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Responder')).toHaveValue('Ainda não chegou.');
  });

  it('adds a reply to the conversation', async () => {
    serve([answered]);
    const user = userEvent.setup();
    renderSupport();
    await user.click(await screen.findByRole('button', { name: /Não recebo o código/ }));
    await user.type(await screen.findByLabelText('Responder'), 'Ainda não chegou.');
    await user.click(screen.getByRole('button', { name: 'Enviar resposta' }));
    const messages = screen.getByRole('list', { name: 'Mensagens' });
    expect(await within(messages).findByText('Ainda não chegou.')).toBeInTheDocument();
    expect(screen.getByLabelText('Responder')).toHaveValue('');
    // writing again hands the ticket back to the team
    expect(screen.getByText('A equipe vai responder em breve.')).toBeInTheDocument();
  });

  it('opens a ticket only once the subject and message are long enough, then shows its conversation', async () => {
    serve([]);
    const user = userEvent.setup();
    renderSupport();
    expect(await screen.findByText('Nenhum ticket ainda')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Novo ticket' }));
    const open = screen.getByRole('button', { name: 'Abrir ticket' });
    expect(open).toBeDisabled();

    await user.click(screen.getByRole('radio', { name: /Problema/ }));
    await user.type(screen.getByLabelText('Assunto'), 'Áudio cai');
    await user.type(screen.getByLabelText('Mensagem'), 'O áudio cai ao trocar de aba.');
    await user.click(open);

    expect(await screen.findByText('O áudio cai ao trocar de aba.')).toBeInTheDocument();
    const post = apiFetch.mock.calls.find(([path, init]) => path === '/api/support/tickets' && init?.method === 'POST');
    expect(JSON.parse(String(post?.[1]?.body))).toEqual({ category: 'problem', subject: 'Áudio cai', body: 'O áudio cai ao trocar de aba.' });
  });
});

describe('SupportButton', () => {
  function Where() { const l = useLocation(); return <p data-testid="where">{l.pathname}</p>; }

  it('shows a dot while a ticket has news, and opens Support in the settings', async () => {
    serve([answered, waiting]);
    const user = userEvent.setup();
    renderWithRoom(<MemoryRouter><SupportButton /><Routes><Route path="*" element={<Where />} /></Routes></MemoryRouter>);
    const button = await screen.findByRole('button', { name: 'Suporte, 1 ticket com novidade' });
    expect(screen.getByTestId('support-dot')).toBeInTheDocument();
    await user.click(button);
    expect(screen.getByTestId('where')).toHaveTextContent('/settings/support');
  });
});
