import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { RoomStoreProvider } from '@/state/RoomStoreProvider';
import { createFakeRoomContextValue } from '@tests/fixtures/roomContextFixture';
import { NotificationsSettings } from '@/features/settings/NotificationsSettings';
import { getSoundPreferences } from '@/shared/soundPreferences';

class FakeNotification {
  static permission: NotificationPermission = 'default';
  static requestPermission = vi.fn(async (): Promise<NotificationPermission> => 'granted');
}

const playSound = vi.fn();
vi.mock('@/shared/sounds', () => ({ playSound: (...args: unknown[]) => playSound(...args) }));

const SWITCH = 'Ativar notificações na área de trabalho';

function renderNotifications(overrides: Parameters<typeof createFakeRoomContextValue>[0] = {}) {
  return render(
    <MemoryRouter>
      <RoomStoreProvider value={createFakeRoomContextValue(overrides)}>
        <NotificationsSettings />
      </RoomStoreProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  FakeNotification.permission = 'default';
  FakeNotification.requestPermission.mockReset().mockImplementation(async () => {
    FakeNotification.permission = 'granted';
    return 'granted';
  });
  vi.stubGlobal('Notification', FakeNotification);
  playSound.mockClear();
  localStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('NotificationsSettings', () => {
  it('shows the switch off while the browser permission is missing, even with the preference saved', () => {
    renderNotifications({ notificationsEnabled: true });
    expect(screen.getByRole('switch', { name: SWITCH })).not.toBeChecked();
    expect(screen.getByText(/Permissão necessária/)).toBeInTheDocument();
  });

  it('shows the reason when permission is denied, without asking again', async () => {
    FakeNotification.permission = 'denied';
    const user = userEvent.setup();
    renderNotifications({ notificationsEnabled: true });
    expect(screen.getByText(/Bloqueadas no navegador/)).toBeInTheDocument();

    await user.click(screen.getByRole('switch', { name: SWITCH }));
    expect(FakeNotification.requestPermission).not.toHaveBeenCalled();
    expect(await screen.findByRole('alert')).toHaveTextContent('Notificações bloqueadas');
  });

  it('asks for permission on the gesture and turns on when granted', async () => {
    const setNotificationsEnabled = vi.fn();
    const user = userEvent.setup();
    renderNotifications({ notificationsEnabled: false, setNotificationsEnabled });
    expect(FakeNotification.requestPermission).not.toHaveBeenCalled();

    await user.click(screen.getByRole('switch', { name: SWITCH }));
    expect(FakeNotification.requestPermission).toHaveBeenCalledOnce();
    expect(setNotificationsEnabled).toHaveBeenCalledWith(true);
  });

  it('stays off and explains when the browser prompt is dismissed', async () => {
    FakeNotification.requestPermission.mockResolvedValue('default');
    const setNotificationsEnabled = vi.fn();
    renderNotifications({ notificationsEnabled: false, setNotificationsEnabled });

    await userEvent.setup().click(screen.getByRole('switch', { name: SWITCH }));
    expect(setNotificationsEnabled).not.toHaveBeenCalled();
    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível ativar as notificações');
  });

  it('shows the switch on with permission granted and the preference saved', () => {
    FakeNotification.permission = 'granted';
    renderNotifications({ notificationsEnabled: true });
    expect(screen.getByRole('switch', { name: SWITCH })).toBeChecked();
    expect(screen.queryByText(/Permissão necessária|Bloqueadas|não disponíveis/i)).not.toBeInTheDocument();
  });

  it('shows the unsupported state and disables the switch without a Notification API', () => {
    vi.unstubAllGlobals();
    renderNotifications({ notificationsEnabled: false });
    expect(screen.getByText(/Não disponíveis/)).toBeInTheDocument();
    expect(screen.getByRole('switch', { name: SWITCH })).toHaveAttribute('data-disabled');
  });

  it('each preview plays its own sound even when that sound is switched off', async () => {
    const user = userEvent.setup();
    renderNotifications();
    const previews = screen.getAllByRole('button', { name: 'Prévia do som' });
    await user.click(previews[0]!);
    expect(playSound).toHaveBeenLastCalledWith('newMessage', { force: true });
    await user.click(previews[1]!);
    expect(playSound).toHaveBeenLastCalledWith('mention', { force: true });
    await user.click(previews[2]!);
    expect(playSound).toHaveBeenLastCalledWith('incomingUser', { force: true });
  });

  it('turns a group of sounds off, and "disable all" holds the others without forgetting them', async () => {
    const user = userEvent.setup();
    renderNotifications();
    await user.click(screen.getByRole('switch', { name: 'Nova mensagem' }));
    expect(screen.getByRole('switch', { name: 'Nova mensagem' })).not.toBeChecked();
    expect(getSoundPreferences()).toMatchObject({ message: false, mention: true });

    await user.click(screen.getByRole('switch', { name: 'Desativar todos os sons de notificação' }));
    expect(screen.getByRole('switch', { name: 'Menção a você' })).toHaveAttribute('data-disabled');
    expect(screen.getByRole('switch', { name: 'Menção a você' })).toBeChecked();

    await user.click(screen.getByRole('switch', { name: 'Desativar todos os sons de notificação' }));
    expect(screen.getByRole('switch', { name: 'Menção a você' })).not.toHaveAttribute('data-disabled');
    expect(screen.getByRole('switch', { name: 'Nova mensagem' })).not.toBeChecked();
  });

  it('re-evaluates the permission when the page becomes visible again', async () => {
    renderNotifications({ notificationsEnabled: true });
    expect(screen.getByRole('switch', { name: SWITCH })).not.toBeChecked();
    FakeNotification.permission = 'granted';
    document.dispatchEvent(new Event('visibilitychange'));
    await waitFor(() => expect(screen.getByRole('switch', { name: SWITCH })).toBeChecked());
  });

  it('turns the preference off without touching the browser permission', async () => {
    FakeNotification.permission = 'granted';
    const setNotificationsEnabled = vi.fn();
    renderNotifications({ notificationsEnabled: true, setNotificationsEnabled });
    await userEvent.setup().click(screen.getByRole('switch', { name: SWITCH }));
    expect(setNotificationsEnabled).toHaveBeenCalledWith(false);
    expect(FakeNotification.requestPermission).not.toHaveBeenCalled();
  });
});
