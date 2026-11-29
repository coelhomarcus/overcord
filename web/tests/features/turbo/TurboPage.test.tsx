import { describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { renderWithRoom } from '@tests/fixtures/roomContextFixture';
import { TurboPage } from '@/features/turbo/TurboPage';

const renderPage = (turboUntil: string | null) => renderWithRoom(<MemoryRouter><TurboPage /></MemoryRouter>, { turboUntil });

describe('TurboPage', () => {
  it('sells Turbo to an account without it, with every way to pay still to come', () => {
    renderPage(null);
    expect(screen.getByRole('heading', { level: 2, name: 'Mais Overcord com o Turbo' })).toBeInTheDocument();
    expect(screen.getByText('R$ 14,90/mês')).toBeInTheDocument();
    const pay = screen.getByRole('region', { name: 'Formas de pagamento' });
    expect(within(pay).getByText('Cartão de crédito')).toBeInTheDocument();
    expect(within(pay).getByText('Pix')).toBeInTheDocument();
    for (const button of screen.getAllByRole('button', { name: 'Em breve' })) expect(button).toBeDisabled();
    expect(screen.getAllByRole('button', { name: 'Em breve' })).toHaveLength(3);
  });

  it('compares the plans row by row', () => {
    renderPage(null);
    const table = screen.getByRole('table');
    const upload = within(table).getByRole('row', { name: /Envio de arquivos/ });
    expect(upload).toHaveTextContent('Até 8MB');
    expect(upload).toHaveTextContent('Até 256MB');
    expect(within(within(table).getByRole('row', { name: /Insígnia no perfil/ })).getByText('Não incluído')).toBeInTheDocument();
  });

  it('explains why Turbo exists and what happens when it ends', () => {
    renderPage(null);
    expect(screen.getByRole('heading', { name: 'Por que o Turbo existe' })).toBeInTheDocument();
    expect(screen.getByText('O que acontece quando o Turbo acaba?')).toBeInTheDocument();
  });

  it('shows a subscriber until when it lasts, without asking to pay', () => {
    renderPage('2099-01-15T12:00:00.000Z');
    expect(screen.getByRole('heading', { level: 2, name: 'Seu Turbo está ativo' })).toBeInTheDocument();
    expect(screen.getByText(/Até 15 de janeiro de 2099/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Em breve' })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Formas de pagamento' })).not.toBeInTheDocument();
  });

  it('writes the limits this server really takes', () => {
    renderWithRoom(<MemoryRouter><TurboPage /></MemoryRouter>, { turboUntil: null, attachmentLimits: { free: 16 * 1024 * 1024, turbo: 1024 * 1024 * 1024 } });
    const upload = within(screen.getByRole('table')).getByRole('row', { name: /Envio de arquivos/ });
    expect(upload).toHaveTextContent('Até 16MB');
    expect(upload).toHaveTextContent('Até 1GB');
    expect(screen.getByText('Arquivos de até 1GB')).toBeInTheDocument();
  });
});
