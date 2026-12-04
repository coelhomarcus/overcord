import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithRoom } from '@tests/fixtures/roomContextFixture';
import { ActivitySettings } from '@/features/activity/ActivitySettings';
import * as activityApi from '@/features/activity/activityApi';
import { initialRoomState } from '@/state/roomReducer';

vi.mock('@/features/activity/activityApi', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/activity/activityApi')>()),
  fetchOwnActivityHistory: vi.fn(),
}));
const fetchOwnHistory = vi.mocked(activityApi.fetchOwnActivityHistory);

beforeEach(() => { fetchOwnHistory.mockReset().mockResolvedValue({ items: [] }); });
describe('ActivitySettings', () => {
  it('splits the tab into sharing and the games list', () => {
    renderWithRoom(<ActivitySettings />, { activitySettings: { sharing: true, hidden: [] } });
    expect(screen.getByRole('region', { name: 'Compartilhamento' })).toContainElement(screen.getByRole('switch', { name: 'Compartilhar minha atividade' }));
    expect(screen.getByRole('region', { name: 'Jogos e apps ocultos' })).toHaveTextContent('Nenhum jogo ou app oculto.');
  });

  it('turns sharing off', async () => {
    const updateActivitySettings = vi.fn(async () => {});
    renderWithRoom(<ActivitySettings />, { activitySettings: { sharing: true, hidden: [] }, updateActivitySettings });
    await userEvent.setup().click(screen.getByRole('switch', { name: 'Compartilhar minha atividade' }));
    expect(updateActivitySettings).toHaveBeenCalledWith({ sharing: false });
  });

  it('lists hidden games from history and can show them again', async () => {
    const updateActivitySettings = vi.fn(async () => {});
    const icon = `/api/activity/icons/${'b'.repeat(64)}.webp`;
    fetchOwnHistory.mockResolvedValue({ items: [
      { key: 'obs-studio', kind: 'using', name: 'OBS Studio', icon, lastPlayedAt: '2026-11-19T10:00:00Z' },
    ] });
    const { container } = renderWithRoom(<ActivitySettings />, {
      state: { ...initialRoomState, me: { ...initialRoomState.me, userId: 'me' } },
      activitySettings: { sharing: true, hidden: ['obs-studio'] },
      updateActivitySettings,
    });
    const show = await screen.findByRole('button', { name: 'Mostrar OBS Studio' });
    expect(container.querySelector('img')).toHaveAttribute('src', icon);
    await userEvent.setup().click(show);
    expect(updateActivitySettings).toHaveBeenCalledWith({ hidden: [] });
  });

  it('says why a change did not save', async () => {
    const updateActivitySettings = vi.fn(async () => { throw new Error('Não foi possível salvar. Tente de novo.'); });
    renderWithRoom(<ActivitySettings />, { activitySettings: { sharing: true, hidden: [] }, updateActivitySettings });
    await userEvent.setup().click(screen.getByRole('switch', { name: 'Compartilhar minha atividade' }));
    expect(await screen.findByText('Não foi possível salvar. Tente de novo.')).toBeInTheDocument();
  });
});
