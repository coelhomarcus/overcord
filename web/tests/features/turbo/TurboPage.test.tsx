import { describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { renderWithRoom } from '@tests/fixtures/roomContextFixture';
import type { RoomContextValue } from '@/state/RoomContext';
import { TurboPage } from '@/features/turbo/TurboPage';

const renderPage = (room: Partial<RoomContextValue>) => renderWithRoom(<MemoryRouter><TurboPage /></MemoryRouter>, room);

describe('TurboPage', () => {
  it('explains how to request Turbo, with tabs to every part of the page', () => {
    renderPage({ turboUntil: null });
    expect(screen.getByRole('heading', { level: 2, name: 'Mais Overcord com o Turbo' })).toBeInTheDocument();
    expect(screen.getAllByText('Peça para o admin').length).toBeGreaterThan(0);
    const tabs = screen.getByRole('navigation', { name: 'Seções do Turbo' });
    expect(within(tabs).getAllByRole('button').map((tab) => tab.textContent)).toEqual(['Início', 'Como obter', 'Melhor do Turbo', 'Comparar', 'Dúvidas']);
    expect(within(tabs).getByRole('button', { name: 'Início' })).toHaveAttribute('aria-current', 'location');
    for (const name of ['Como obter o Turbo', 'Melhor do Turbo', 'Compare os recursos', 'Dúvidas']) {
      expect(screen.getByRole('region', { name })).toBeInTheDocument();
    }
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

  it('shows when an active grant expires', () => {
    renderPage({ turboUntil: '2099-01-15T12:00:00.000Z' });
    expect(screen.getByRole('heading', { level: 2, name: 'Seu Turbo está ativo' })).toBeInTheDocument();
    expect(screen.getByText(/Até 15 de janeiro de 2099/)).toBeInTheDocument();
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
