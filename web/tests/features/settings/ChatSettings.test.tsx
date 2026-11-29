import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { renderWithRoom } from '@tests/fixtures/roomContextFixture';
import { ChatSettings } from '@/features/settings/ChatSettings';
import { TurboUpsellHost } from '@/features/turbo/TurboUpsellHost';

describe('ChatSettings', () => {
  it('with Turbo, the compression default is the account\'s to choose', async () => {
    const setCompressImagesDefault = vi.fn();
    renderWithRoom(<ChatSettings />, { compressImagesDefault: true, setCompressImagesDefault, turboUntil: '2099-01-01T00:00:00.000Z' });
    await userEvent.setup().click(screen.getByRole('switch', { name: 'Compactar imagens por padrão' }));
    expect(setCompressImagesDefault.mock.calls[0]?.[0]).toBe(false);
  });

  it('without Turbo, it stays on and its badge offers Turbo', async () => {
    const user = userEvent.setup();
    renderWithRoom(<MemoryRouter><ChatSettings /><TurboUpsellHost /></MemoryRouter>, { compressImagesDefault: false, turboUntil: null });
    const locked = screen.getByRole('switch', { name: 'Compactar imagens por padrão (sempre ligado sem o Turbo)' });
    expect(locked).toHaveAttribute('aria-checked', 'true');
    expect(locked).toHaveAttribute('data-disabled');
    await user.click(screen.getByRole('button', { name: 'Disponível com o Turbo' }));
    expect(await screen.findByRole('dialog', { name: 'Envie imagens na qualidade original' })).toBeInTheDocument();
  });
});
