import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderAdmin } from './adminFixture';
import { clearAdminResources } from '@/features/admin/adminResources';
import { ConnectionsPage } from '@/features/admin/ConnectionsPage';
import * as adminApi from '@/features/admin/adminApi';

vi.mock('@/features/admin/adminApi');
const mocked = vi.mocked(adminApi);

const provider = (over: Partial<adminApi.AdminProviderSummary>): adminApi.AdminProviderSummary => ({
  provider: 'steam', configured: true, total: 0, accounts: 0, shown: 0, failing: 0, pending: 0, dueNextDay: 0, snapshotBytes: 0,
  lastSyncedAt: null, waitingUntil: null, errors: [], ...over,
});

const overview: adminApi.AdminConnectionsOverview = {
  timeZone: 'America/Belem',
  policy: { syncIntervalMs: 86_400_000, providerRequestIntervalMs: 1100, githubSyncIntervalMs: 65_000, maxConnections: 8 },
  services: { steam: true, twitch: false, igdb: false, myanimelist: true, steamgriddb: false, mediaProxy: true },
  providers: [
    provider({ provider: 'steam', total: 12, accounts: 12, shown: 10, failing: 2, dueNextDay: 11, errors: [{ code: 'private', count: 2 }] }),
    provider({ provider: 'twitch', configured: false }),
    provider({ provider: 'github', total: 3, accounts: 3, shown: 3 }),
    provider({ provider: 'myanimelist' }),
    provider({ provider: 'url', total: 20, accounts: 9, shown: 18 }),
  ],
  usage: {
    days: ['2026-11-28', '2026-11-29'],
    services: ['steam', 'twitch', 'github', 'myanimelist', 'igdb', 'steamgriddb', 'other'],
    rows: [
      { day: '2026-11-28', service: 'steam', purpose: 'api', requests: 40, failures: 1, rateLimited: 1, bytes: 2048 },
      { day: '2026-11-29', service: 'steam', purpose: 'media', requests: 10, failures: 0, rateLimited: 0, bytes: 1024 * 1024 },
    ],
    lastDay: [
      { service: 'steam', purpose: 'api', requests: 30, failures: 1, rateLimited: 1, bytes: 1024 },
      { service: 'steam', purpose: 'media', requests: 10, failures: 0, rateLimited: 0, bytes: 1024 * 1024 },
    ],
  },
  failing: [{
    id: 'c1', provider: 'steam', value: 'ana', url: 'https://steamcommunity.com/id/ana', syncError: 'private', attempts: 4,
    syncedAt: null, nextSyncAt: '2026-11-30T10:00:00.000Z', user: { id: 'u1', username: 'ana', displayName: 'Ana', avatar: '', avatarColor: 'blurple' },
  }],
};

const open = () => renderAdmin(<ConnectionsPage />, { path: '/admin/connections', pattern: '/admin/connections' });

beforeEach(() => {
  clearAdminResources();
  vi.clearAllMocks();
  mocked.fetchAdminConnections.mockResolvedValue(overview);
});

describe('ConnectionsPage', () => {
  it('sums the last day of calls to the external services', async () => {
    open();
    const figure = (await screen.findByText('Requisições nas últimas 24 h')).parentElement!;
    expect(figure).toHaveTextContent('40');
    expect(screen.getByText('30 de dados, 10 de mídia')).toBeInTheDocument();
    expect(screen.getByText('1 por limite de requisições')).toBeInTheDocument();
  });

  it('shows each service, a disabled one marked, with its sync errors', async () => {
    open();
    const steam = await screen.findByRole('region', { name: 'Steam' });
    expect(within(steam).getByText('Perfil ou dados privados')).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Twitch' })).getByText('Desativado no servidor')).toBeInTheDocument();
  });

  it('links a failing connection to its account', async () => {
    open();
    const link = await screen.findByRole('link', { name: /Ana/ });
    expect(link).toHaveAttribute('href', '/admin/users/u1?tab=connections');
  });

  it('the chart switches between data calls and media', async () => {
    const u = userEvent.setup();
    open();
    await u.click(await screen.findByRole('radio', { name: 'Mídia' }));
    expect(screen.getByRole('radio', { name: 'Mídia' })).toHaveAttribute('aria-checked', 'true');
  });
});
