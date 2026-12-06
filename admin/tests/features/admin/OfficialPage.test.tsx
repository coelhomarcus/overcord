import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderAdmin } from './adminFixture';
import { OfficialPage } from '@/features/admin/OfficialPage';
import * as adminApi from '@/features/admin/adminApi';

vi.mock('@/features/admin/adminApi');
const mocked = vi.mocked(adminApi);

const account: adminApi.OfficialAccount = { id: 'o1', username: 'overcord', displayName: 'Overcord', avatar: '', avatarColor: 'blurple', bio: '' };

beforeEach(() => {
  vi.clearAllMocks();
  mocked.sendAnnouncement.mockResolvedValue({ id: 'a1' });
  mocked.createOfficialAccount.mockResolvedValue({ account });
});

describe('official account', () => {
  it('creates the account when there is none', async () => {
    const u = userEvent.setup();
    mocked.fetchOfficial.mockResolvedValue({ account: null, announcements: [] });
    renderAdmin(<OfficialPage />, { path: '/admin/official', pattern: '/admin/official' });
    await u.click(await screen.findByRole('button', { name: 'Criar conta oficial' }));
    await waitFor(() => expect(mocked.createOfficialAccount).toHaveBeenCalledWith({ username: 'overcord', displayName: 'Overcord' }));
  });

  it('sends an announcement only after confirming, and shows the delivery', async () => {
    const u = userEvent.setup();
    mocked.fetchOfficial.mockResolvedValue({
      account,
      announcements: [{ id: 'a0', text: 'Bem-vindos!', author: 'root', audienceCount: 120, deliveredCount: 120, createdAt: '2026-11-01T12:00:00.000Z', finishedAt: '2026-11-01T12:01:00.000Z' }],
    });
    renderAdmin(<OfficialPage />, { path: '/admin/official', pattern: '/admin/official' });
    expect(await screen.findByText('120 de 120 contas receberam')).toBeInTheDocument();
    await u.type(screen.getByLabelText('Mensagem'), 'Novidade: chamadas em grupo');
    await u.click(screen.getByRole('button', { name: 'Enviar para todos' }));
    const dialog = await screen.findByRole('dialog');
    expect(mocked.sendAnnouncement).not.toHaveBeenCalled();
    await u.click(within(dialog).getByRole('button', { name: 'Enviar agora' }));
    await waitFor(() => expect(mocked.sendAnnouncement).toHaveBeenCalledWith('Novidade: chamadas em grupo'));
  });
});
