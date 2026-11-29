import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderAdmin, auditRow } from './adminFixture';
import { addDays, todayKey } from '@/shared/lib/calendarDay';
import { UserDetailPage } from '@/features/admin/UserDetailPage';
import * as adminApi from '@/features/admin/adminApi';

vi.mock('@/features/admin/adminApi');
const mocked = vi.mocked(adminApi);

const detail = (turbo: adminApi.AdminTurbo): adminApi.AdminUserDetail => ({
  user: { id: 'u1', username: 'ana', displayName: 'Ana', avatar: '', avatarColor: 'blurple', role: 'user', status: 'active', createdAt: '2026-01-01T00:00:00.000Z', lastSeenAt: null, online: false, email: 'ana@example.com', statusReason: '', statusChangedAt: null },
  servers: [],
  turbo,
  storage: { bytes: 0, files: 0 },
  history: [auditRow()],
});
const grant = (over: Partial<adminApi.TurboGrant> = {}): adminApi.TurboGrant => ({
  id: 'g1', source: 'admin', state: 'active', startsAt: '2026-11-01T00:00:00.000Z', endsAt: '2099-01-01T00:00:00.000Z', revokedAt: null,
  grantedBy: 'admin-1', grantedByUsername: 'root', reason: 'apoiou o projeto', createdAt: '2026-11-01T00:00:00.000Z', ...over,
});
const openTurbo = () => renderAdmin(<UserDetailPage viewerId="admin-1" />, { path: '/admin/users/u1?tab=turbo', pattern: '/admin/users/:id' });

beforeEach(() => {
  vi.clearAllMocks();
  mocked.fetchAudit.mockResolvedValue({ items: [], nextCursor: null });
  mocked.grantTurbo.mockResolvedValue({ ok: true });
  mocked.revokeTurbo.mockResolvedValue({ ok: true });
});

describe('Turbo tab', () => {
  it('grants a preset length with a reason and reloads the account', async () => {
    const u = userEvent.setup();
    mocked.fetchAdminUser.mockResolvedValue(detail({ until: null, grants: [] }));
    openTurbo();
    expect(await screen.findByText('Sem Turbo')).toBeInTheDocument();
    expect(screen.getByText('A conta nunca teve Turbo')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Remover Turbo' })).not.toBeInTheDocument();
    await u.click(screen.getByRole('button', { name: '1 semana' }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('@ana ganha 1 semana de Turbo, somado ao que já tem.');
    await u.type(within(dialog).getByLabelText(/Motivo/), 'parceria');
    await u.click(within(dialog).getByRole('button', { name: 'Conceder' }));
    await waitFor(() => expect(mocked.grantTurbo).toHaveBeenCalledWith('u1', { duration: '7d' }, 'parceria'));
    await waitFor(() => expect(mocked.fetchAdminUser).toHaveBeenCalledTimes(2));
  });

  it('grants until the end of a chosen day', async () => {
    const u = userEvent.setup();
    mocked.fetchAdminUser.mockResolvedValue(detail({ until: null, grants: [] }));
    openTurbo();
    const submit = await screen.findByRole('button', { name: 'Conceder até a data' });
    expect(submit).toBeDisabled();
    // a date input takes the whole value at once, as a browser's picker sets it
    const day = addDays(todayKey(), 10);
    fireEvent.change(screen.getByLabelText('Data em que o Turbo acaba'), { target: { value: day } });
    await u.click(submit);
    await u.type(within(await screen.findByRole('dialog')).getByLabelText(/Motivo/), 'evento');
    await u.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Conceder' }));
    const until = new Date(`${day}T23:59:59.999`).toISOString();
    await waitFor(() => expect(mocked.grantTurbo).toHaveBeenCalledWith('u1', { until }, 'evento'));
  });

  it('shows the Turbo in effect with its grants and removes it with a reason', async () => {
    const u = userEvent.setup();
    mocked.fetchAdminUser.mockResolvedValue(detail({
      until: '2099-01-01T00:00:00.000Z',
      grants: [grant(), grant({ id: 'g0', source: 'payment', state: 'revoked', grantedBy: null, grantedByUsername: null, reason: '', endsAt: '2026-11-02T00:00:00.000Z', revokedAt: '2026-11-01T12:00:00.000Z' })],
    }));
    openTurbo();
    expect(await screen.findByText(/^Ativo até/)).toBeInTheDocument();
    expect(screen.getByText('Em vigor')).toBeInTheDocument();
    expect(screen.getByText('Removido')).toBeInTheDocument();
    expect(screen.getByText(/Por @root: “apoiou o projeto”/)).toBeInTheDocument();
    expect(screen.getByText('Pagamento')).toBeInTheDocument();
    await u.click(screen.getByRole('button', { name: 'Remover Turbo' }));
    await u.type(within(await screen.findByRole('dialog')).getByLabelText(/Motivo/), 'pedido da conta');
    await u.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Remover' }));
    await waitFor(() => expect(mocked.revokeTurbo).toHaveBeenCalledWith('u1', 'pedido da conta'));
  });
});
