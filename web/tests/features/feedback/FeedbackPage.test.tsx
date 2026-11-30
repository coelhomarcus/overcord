import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { renderWithRoom } from '@tests/fixtures/roomContextFixture';
import { FeedbackPage } from '@/features/feedback/FeedbackPage';
import type { OwnFeedback } from '@/features/feedback/myFeedback';
import * as api from '@/shared/api/api';

vi.mock('@/shared/api/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/api/api')>()),
  apiFetch: vi.fn(),
}));
const apiFetch = vi.mocked(api.apiFetch);

const answered: OwnFeedback = {
  id: 'f1', category: 'idea', title: 'Fixar conversas', body: 'Queria fixar conversas no topo.', status: 'approved',
  response: 'Boa ideia! Entra na próxima versão.', respondedAt: '2026-11-20T12:00:00.000Z', createdAt: '2026-11-18T12:00:00.000Z', unseen: true,
};
const waiting: OwnFeedback = {
  id: 'f2', category: 'problem', title: 'Áudio cai', body: 'O áudio cai ao trocar de aba.', status: 'open',
  response: '', respondedAt: null, createdAt: '2026-11-10T12:00:00.000Z', unseen: false,
};

function serve(items: OwnFeedback[]) {
  apiFetch.mockImplementation(async (path, init) => {
    if (path === '/api/feedback' && !init?.method) return { items } as never;
    if (path === '/api/feedback/seen') return { ok: true } as never;
    if (path === '/api/feedback' && init?.method === 'POST') {
      const body = JSON.parse(String(init.body)) as Pick<OwnFeedback, 'category' | 'title' | 'body'>;
      return { item: { ...waiting, id: 'new', ...body } } as never;
    }
    throw new Error(`unexpected ${path}`);
  });
}

const renderPage = () => renderWithRoom(<MemoryRouter><FeedbackPage /></MemoryRouter>);

beforeEach(() => { apiFetch.mockReset(); });

describe('FeedbackPage', () => {
  it('lists what was sent with its status, opens the news with the team answer and marks it read', async () => {
    serve([answered, waiting]);
    renderPage();
    const list = await screen.findByRole('list', { name: 'Seus feedbacks' });
    expect(within(list).getByRole('button', { name: /Fixar conversas/ })).toBeInTheDocument();
    expect(within(list).getByText('Aprovado')).toBeInTheDocument();
    expect(within(list).getByText('Enviado')).toBeInTheDocument();
    // the news is open at once, with the answer, and stays marked while the page is open
    expect(screen.getByText('Boa ideia! Entra na próxima versão.')).toBeInTheDocument();
    expect(screen.getByText('Novidade')).toBeInTheDocument();
    expect(apiFetch).toHaveBeenCalledWith('/api/feedback/seen', { method: 'POST' });
  });

  it('sends a new one from its dialog, only once the title and description are long enough', async () => {
    serve([]);
    const user = userEvent.setup();
    renderPage();
    expect(await screen.findByText('Nada enviado ainda')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Novo feedback' }));
    const dialog = await screen.findByRole('dialog', { name: 'Novo feedback' });
    const send = within(dialog).getByRole('button', { name: 'Enviar feedback' });
    expect(send).toBeDisabled();

    await user.click(screen.getByRole('radio', { name: /Problema/ }));
    await user.type(screen.getByLabelText('Título'), 'Áudio cai');
    await user.type(screen.getByLabelText('Descrição'), 'O áudio cai ao trocar de aba.');
    await user.click(send);

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    const post = apiFetch.mock.calls.find(([path, init]) => path === '/api/feedback' && init?.method === 'POST');
    expect(JSON.parse(String(post?.[1]?.body))).toEqual({ category: 'problem', title: 'Áudio cai', body: 'O áudio cai ao trocar de aba.' });
    expect(within(await screen.findByRole('list', { name: 'Seus feedbacks' })).getByText('Áudio cai')).toBeInTheDocument();
  });
});
