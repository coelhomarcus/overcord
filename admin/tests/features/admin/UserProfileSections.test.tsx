import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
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

const profile: adminApi.AdminUserProfile = {
  profile: {
    id: 'u1', username: 'ana', displayName: 'Ana', avatar: '', avatarPoster: '', avatarColor: 'blurple', banner: '', bio: 'Oi, eu sou a Ana.',
    memberSince: '2026-01-01T00:00:00.000Z', online: true, presence: 'invisible',
    customStatus: { emoji: '🎮', text: 'jogando', expiresAt: null },
  },
  badges: [{ id: 'developer', grantedAt: '2026-02-01T00:00:00.000Z' }],

};

const open = (tab: string) => renderAdmin(<UserDetailPage viewerId="admin-1" />, { path: `/admin/users/u1?tab=${tab}`, pattern: '/admin/users/:id' });

beforeEach(() => {
  vi.clearAllMocks();
  mocked.fetchAdminUser.mockResolvedValue(detail);
  mocked.fetchAdminUserProfile.mockResolvedValue(profile);
  mocked.fetchAudit.mockResolvedValue({ items: [], nextCursor: null });
});

describe('the profile preview tab', () => {
  it('shows the profile card, badges and status', async () => {
    open('preview');
    const preview = await screen.findByTestId('profile-preview');
    expect(within(preview).getByRole('heading', { name: 'Ana' })).toBeInTheDocument();
    expect(within(preview).getByText('Oi, eu sou a Ana.')).toBeInTheDocument();
    expect(within(preview).getByText('jogando')).toBeInTheDocument();
    expect(within(preview).getByRole('img', { name: 'Desenvolvedor' })).toBeInTheDocument();
    // an invisible account reads as offline to a visitor
    expect(within(preview).getByRole('img', { name: 'Offline' })).toBeInTheDocument();
    expect(mocked.fetchAdminUserProfile).toHaveBeenCalledWith('u1');
  });
});
