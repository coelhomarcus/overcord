import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, screen } from '@testing-library/react';
import { renderWithRoom } from '@tests/fixtures/roomContextFixture';
import { useTurbo } from '@/features/turbo/useTurbo';
import { syncServerClock } from '@/features/activity/serverClock';

function TurboProbe() {
  const turbo = useTurbo();
  return <output>{turbo.active ? `ativo até ${turbo.until?.toISOString()}` : 'sem Turbo'}</output>;
}

describe('useTurbo', () => {
  afterEach(() => {
    syncServerClock(Date.now());
    vi.useRealTimers();
  });

  it('reads an account without Turbo as locked', () => {
    renderWithRoom(<TurboProbe />, { turboUntil: null });
    expect(screen.getByRole('status')).toHaveTextContent('sem Turbo');
  });

  it('locks again on its own when the Turbo ends', () => {
    vi.useFakeTimers({ now: new Date('2026-11-29T12:00:00Z') });
    renderWithRoom(<TurboProbe />, { turboUntil: '2026-11-29T12:00:05.000Z' });
    expect(screen.getByRole('status')).toHaveTextContent('ativo até 2026-11-29T12:00:05.000Z');
    act(() => { vi.advanceTimersByTime(5_000); });
    expect(screen.getByRole('status')).toHaveTextContent('sem Turbo');
  });

  it('reads the end on the server clock, not on a device clock that is off', () => {
    vi.useFakeTimers({ now: new Date('2026-11-29T12:00:00Z') });
    // the server is an hour ahead: a Turbo that ended 30 minutes ago on its clock is over
    syncServerClock(Date.parse('2026-11-29T13:00:00Z'));
    renderWithRoom(<TurboProbe />, { turboUntil: '2026-11-29T12:30:00.000Z' });
    expect(screen.getByRole('status')).toHaveTextContent('sem Turbo');
  });

  it('ignores a date it cannot read', () => {
    renderWithRoom(<TurboProbe />, { turboUntil: 'not a date' });
    expect(screen.getByRole('status')).toHaveTextContent('sem Turbo');
  });
});
