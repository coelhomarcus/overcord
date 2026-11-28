import { describe, expect, it } from 'vitest';
import { formatActivityTimer, playedAgo } from '@/features/activity/activityTime';

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

describe('formatActivityTimer', () => {
  it('reads as a stopwatch: minutes and seconds, then hours', () => {
    expect(formatActivityTimer(0)).toBe('0:00');
    expect(formatActivityTimer(42_000)).toBe('0:42');
    expect(formatActivityTimer(41 * MIN + 28_000)).toBe('41:28');
    expect(formatActivityTimer(HOUR + 19 * MIN + 35_000)).toBe('1:19:35');
    expect(formatActivityTimer(26 * HOUR + 5 * MIN)).toBe('26:05:00');
  });

  it('never runs backwards from a start a little in the future', () => {
    expect(formatActivityTimer(-5_000)).toBe('0:00');
  });
});

describe('playedAgo', () => {
  it('picks the largest whole unit', () => {
    expect(playedAgo(30_000)).toBe('Agora há pouco');
    expect(playedAgo(25 * MIN)).toBe('25 min atrás');
    expect(playedAgo(HOUR + 59 * MIN)).toBe('1h atrás');
    expect(playedAgo(2 * DAY + HOUR)).toBe('2d atrás');
    expect(playedAgo(15 * DAY)).toBe('Há 2 sem.');
    expect(playedAgo(40 * DAY)).toBe('Há 1 mês');
    expect(playedAgo(65 * DAY)).toBe('Há 2 meses');
    expect(playedAgo(400 * DAY)).toBe('Há 1 ano');
    expect(playedAgo(800 * DAY)).toBe('Há 2 anos');
  });
});
