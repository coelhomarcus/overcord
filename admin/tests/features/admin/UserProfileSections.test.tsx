import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderAdmin, auditRow } from './adminFixture';
import { UserDetailPage } from '@/features/admin/UserDetailPage';
import * as adminApi from '@/features/admin/adminApi';

vi.mock('@/features/admin/adminApi');
const mocked = vi.mocked(adminApi);

const detail: adminApi.AdminUserDetail = {
  user: { id: 'u1', username: 'ana', displayName: 'Ana', avatar: '', avatarColor: 'blurple', role: 'user', status: 'active', createdAt: '2026-01-01T00:00:00.000Z', lastSeenAt: null, online: false, email: 'ana@example.com', statusReason: '', statusChangedAt: null },
  servers: [],
  storage: { bytes: 0, files: 0 },
  history: [auditRow()],
};

const steam: adminApi.AdminConnection = {
  id: 'c1', provider: 'steam', value: 'ana', url: 'https://steamcommunity.com/id/ana', position: 0, showOnProfile: true, status: 'error',
  syncedAt: '2026-11-28T10:00:00.000Z', nextSyncAt: '2026-11-30T10:00:00.000Z', syncing: false, syncError: 'rate_limited', attempts: 3,
  snapshotBytes: 2048, widgets: ['steam-profile'], onWall: ['steam-profile'],
};
const link: adminApi.AdminConnection = {
  ...steam, id: 'c2', provider: 'url', value: 'https://ana.dev', url: 'https://ana.dev', status: 'ready', nextSyncAt: null, syncError: null,
  attempts: 0, snapshotBytes: 0, widgets: [], onWall: [], showOnProfile: false,
};

const profile: adminApi.AdminUserProfile = {
  profile: {
    id: 'u1', username: 'ana', displayName: 'Ana', avatar: '', avatarPoster: '', avatarColor: 'blurple', banner: '', bio: 'Oi, eu sou a Ana.',
    profileLinks: ['https://github.com/ana', 'https://ana.dev'], memberSince: '2026-01-01T00:00:00.000Z', online: true, presence: 'invisible',
    customStatus: { emoji: '🎮', text: 'jogando', expiresAt: null },
  },
  badges: [{ id: 'developer', grantedAt: '2026-02-01T00:00:00.000Z' }],
  wall: { widgets: [
    { connection: { id: 'c1', provider: 'steam', value: 'ana', url: 'https://steamcommunity.com/id/ana', syncError: null }, type: 'steam-profile',
      data: { kind: 'steam-profile', name: 'Ana na Steam', avatarUrl: null, level: 12, owned: 40, currentGame: null } },
    { connection: null, type: 'igdb-liked-games', data: { kind: 'games', items: [] } },
  ] },
  connections: [steam, link],
};

const open = (tab: string) => renderAdmin(<UserDetailPage viewerId="admin-1" />, { path: `/admin/users/u1?tab=${tab}`, pattern: '/admin/users/:id' });

beforeEach(() => {
  vi.clearAllMocks();
  mocked.fetchAdminUser.mockResolvedValue(detail);
  mocked.fetchAdminUserProfile.mockResolvedValue(profile);
  mocked.fetchAudit.mockResolvedValue({ items: [], nextCursor: null });
});

describe('the profile preview tab', () => {
  it('draws the profile as a visitor sees it: card, badges, connections and Wall', async () => {
    open('preview');
    const preview = await screen.findByTestId('profile-preview');
    expect(within(preview).getByRole('heading', { name: 'Ana' })).toBeInTheDocument();
    expect(within(preview).getByText('Oi, eu sou a Ana.')).toBeInTheDocument();
    expect(within(preview).getByText('jogando')).toBeInTheDocument();
    expect(within(preview).getByRole('img', { name: 'Desenvolvedor' })).toBeInTheDocument();
    // an invisible account reads as offline to a visitor
    expect(within(preview).getByRole('img', { name: 'Offline' })).toBeInTheDocument();
    expect(within(preview).getByRole('link', { name: 'Abrir @ana em GitHub' })).toBeInTheDocument();
    expect(within(preview).getByRole('article', { name: 'Perfil Steam' })).toHaveTextContent('Ana na Steam');
    expect(within(preview).getByText('Nenhum jogo escolhido ainda.')).toBeInTheDocument();
    expect(mocked.fetchAdminUserProfile).toHaveBeenCalledWith('u1');
  });
});

describe('the connections tab', () => {
  it('lists every connection with its sync state, the hidden ones included', async () => {
    open('connections');
    expect(await screen.findByText('Falhou')).toBeInTheDocument();
    expect(screen.getByText(/Limite de requisições do serviço · 3 tentativas/)).toBeInTheDocument();
    expect(screen.getByText('Oculta no perfil')).toBeInTheDocument();
    expect(screen.getByText('2 conexões')).toBeInTheDocument();
    // a plain link is never synced, so it offers no resync
    expect(screen.getAllByRole('button', { name: 'Sincronizar agora' })).toHaveLength(1);
  });

  it('resyncing asks for a reason and reloads', async () => {
    const u = userEvent.setup();
    mocked.resyncUserConnection.mockResolvedValue({ ok: true });
    open('connections');
    await u.click(await screen.findByRole('button', { name: 'Sincronizar agora' }));
    await u.type(await screen.findByLabelText(/Motivo/), 'dados velhos');
    await u.click(screen.getByRole('button', { name: 'Sincronizar' }));
    await waitFor(() => expect(mocked.resyncUserConnection).toHaveBeenCalledWith('u1', 'c1', 'dados velhos'));
    await waitFor(() => expect(mocked.fetchAdminUserProfile).toHaveBeenCalledTimes(2));
  });

  it('removing a connection asks for a reason', async () => {
    const u = userEvent.setup();
    mocked.removeUserConnection.mockResolvedValue({ ok: true });
    open('connections');
    await u.click((await screen.findAllByRole('button', { name: 'Remover' }))[1]!);
    await u.type(await screen.findByLabelText(/Motivo/), 'link proibido');
    await u.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Remover' }));
    await waitFor(() => expect(mocked.removeUserConnection).toHaveBeenCalledWith('u1', 'c2', 'link proibido'));
  });
});
