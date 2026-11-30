import { describe, expect, it } from 'vitest';
import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router';
import { renderWithRoom as renderInRoom } from '@tests/fixtures/roomContextFixture';
import type { RoomContextValue } from '@/state/RoomContext';
import { TurboUpsellHost } from '@/features/turbo/TurboUpsellHost';
import { TurboCheckoutHost } from '@/features/turbo/TurboCheckoutHost';
import { TurboBadge } from '@/features/turbo/TurboBadge';
import { openTurboUpsell } from '@/features/turbo/turboUpsell';

// the upsell links to the Turbo page, so it needs a router
const renderWithRoom = (ui: ReactElement, room: Partial<RoomContextValue>) => renderInRoom(<MemoryRouter>{ui}</MemoryRouter>, room);


describe('Turbo upsell', () => {
  it('opens on the perk a locked spot asks for, with the price, and leads to the checkout', async () => {
    const u = userEvent.setup();
    renderWithRoom(<><TurboBadge feature="streamQuality" /><TurboUpsellHost /><TurboCheckoutHost /></>, { turboUntil: null });

    await u.click(screen.getByRole('button', { name: 'Disponível com o Turbo' }));
    const dialog = await screen.findByRole('dialog', { name: 'Transmita em 1440p a 60 fps' });
    expect(dialog).toHaveTextContent('R$ 14,90/mês');
    expect(dialog).toHaveTextContent('Por que o Turbo existe');
    expect(within(within(dialog).getByRole('list', { name: 'O que o Turbo libera' })).getAllByRole('listitem')).toHaveLength(5);

    await u.click(within(dialog).getByRole('button', { name: 'Assinar' }));
    const checkout = await screen.findByRole('dialog', { name: 'Finalização' });
    expect(within(checkout).getByRole('button', { name: 'Em breve' })).toBeDisabled();
  });

  it('a badge for a locked spot opens it too, from the keyboard', async () => {
    const u = userEvent.setup();
    renderWithRoom(<><TurboBadge feature="uploads" /><TurboUpsellHost /></>, { turboUntil: null });
    await u.tab();
    expect(screen.getByRole('button', { name: 'Disponível com o Turbo' })).toHaveFocus();
    await u.keyboard('{Enter}');
    expect(await screen.findByRole('dialog', { name: 'Envie arquivos de até 256MB' })).toBeInTheDocument();
  });

  it('a plain badge is only a label', () => {
    renderWithRoom(<TurboBadge />, { turboUntil: null });
    expect(screen.getByText('Turbo')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('tells an account that already has Turbo until when, without selling it again', async () => {
    renderWithRoom(<TurboUpsellHost />, { turboUntil: '2099-01-15T12:00:00.000Z' });
    act(() => openTurboUpsell('general'));
    const dialog = await screen.findByRole('dialog', { name: 'Seu Turbo está ativo' });
    expect(dialog).toHaveTextContent('Até 15 de janeiro de 2099');
    expect(within(dialog).queryByRole('button', { name: 'Assinar' })).not.toBeInTheDocument();
    expect(within(dialog).getAllByLabelText('Liberado')).toHaveLength(5);
  });
});
