import { describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { renderWithRoom } from '@tests/fixtures/roomContextFixture';
import type { RoomContextValue } from '@/state/RoomContext';
import { TurboPage } from '@/features/turbo/TurboPage';
import { TurboCheckoutHost } from '@/features/turbo/TurboCheckoutHost';

const renderPage = (room: Partial<RoomContextValue>) => renderWithRoom(<MemoryRouter><TurboPage /><TurboCheckoutHost /></MemoryRouter>, room);

describe('TurboPage', () => {
  it('sells Turbo to an account without it, with tabs to every part of the page', () => {
    renderPage({ turboUntil: null });
    expect(screen.getByRole('heading', { level: 2, name: 'Mais Overcord com o Turbo' })).toBeInTheDocument();
    const tabs = screen.getByRole('navigation', { name: 'Seções do Turbo' });
    expect(within(tabs).getAllByRole('button').map((tab) => tab.textContent)).toEqual(['Início', 'Por que existe', 'Melhor do Turbo', 'Planos', 'Comparar', 'Dúvidas']);
    expect(within(tabs).getByRole('button', { name: 'Início' })).toHaveAttribute('aria-current', 'location');
    for (const name of ['Por que o Turbo existe', 'Melhor do Turbo', 'Escolha seu plano', 'Compare os planos', 'Dúvidas']) {
      expect(screen.getByRole('region', { name })).toBeInTheDocument();
    }
  });

  it('offers a one-time payment or a monthly one, and carries the choice to the checkout', async () => {
    const u = userEvent.setup();
    renderPage({ turboUntil: null });
    const plans = screen.getByRole('region', { name: 'Escolha seu plano' });
    const turboCard = within(plans).getByRole('article', { name: 'Turbo' });
    expect(within(turboCard).getByRole('radio', { name: /Mensal/ })).toBeChecked();

    await u.click(within(turboCard).getByRole('radio', { name: /Pagamento único/ }));
    await u.click(within(turboCard).getByRole('button', { name: 'Assinar' }));

    const checkout = await screen.findByRole('dialog', { name: 'Finalização' });
    expect(within(checkout).getByRole('radio', { name: /Pagamento único/ })).toBeChecked();
    expect(checkout).toHaveTextContent('/ 1 mês');
    expect(checkout).toHaveTextContent('não renova sozinho');

    await u.click(within(checkout).getByRole('radio', { name: /Mensal/ }));
    expect(checkout).toHaveTextContent('/ mês');
    expect(checkout).toHaveTextContent('assinatura automática');
    // the payment arrives with Mercado Pago: until then the last step cannot be taken
    expect(within(checkout).getByRole('button', { name: 'Em breve' })).toBeDisabled();

    // the page's card follows what was chosen in the checkout
    await u.click(within(checkout).getByRole('button', { name: 'Voltar' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Finalização' })).not.toBeInTheDocument());
    expect(within(turboCard).getByRole('radio', { name: /Mensal/ })).toBeChecked();
  });

  it('compares the plans row by row', () => {
    renderPage({ turboUntil: null });
    const table = screen.getByRole('table');
    const upload = within(table).getByRole('row', { name: /Envio de arquivos/ });
    expect(upload).toHaveTextContent('Até 8MB');
    expect(upload).toHaveTextContent('Até 256MB');
    const badge = within(table).getByRole('row', { name: /Insígnia Turbo/ });
    expect(within(badge).getByText('Não incluído')).toBeInTheDocument();
    expect(within(badge).getByText('Incluído')).toBeInTheDocument();
  });

  it('explains why Turbo exists and what happens when it ends', () => {
    renderPage({ turboUntil: null });
    expect(screen.getByRole('heading', { name: 'Mantenha o Overcord no ar' })).toBeInTheDocument();
    expect(screen.getByText('O que acontece quando o Turbo acaba?')).toBeInTheDocument();
    expect(screen.getByText('Qual a diferença entre pagamento único e mensal?')).toBeInTheDocument();
  });

  it('shows a subscriber until when it lasts, without asking to pay', () => {
    renderPage({ turboUntil: '2099-01-15T12:00:00.000Z' });
    expect(screen.getByRole('heading', { level: 2, name: 'Seu Turbo está ativo' })).toBeInTheDocument();
    expect(screen.getByText(/Até 15 de janeiro de 2099/)).toBeInTheDocument();
    expect(screen.getByText('Ativo até 15 de janeiro de 2099')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Assinar' })).not.toBeInTheDocument();
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
  });

  it('writes the limits this server really takes', () => {
    renderPage({ turboUntil: null, attachmentLimits: { free: 16 * 1024 * 1024, turbo: 1024 * 1024 * 1024 } });
    const upload = within(screen.getByRole('table')).getByRole('row', { name: /Envio de arquivos/ });
    expect(upload).toHaveTextContent('Até 16MB');
    expect(upload).toHaveTextContent('Até 1GB');
    expect(screen.getAllByText('Arquivos de até 1GB').length).toBeGreaterThan(0);
  });
});
