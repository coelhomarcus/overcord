import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { TURBO_GRANT_MAX_AHEAD_MS, parseTurboGrantPeriod } from '../../../src/modules/admin/adminPolicy.js';

const now = new Date('2026-11-29T12:00:00Z');
const DAY_MS = 24 * 60 * 60 * 1000;

describe('parseTurboGrantPeriod', () => {
  it('reads the preset lengths', () => {
    assert.deepEqual(parseTurboGrantPeriod({ duration: '1d' }, now), { durationMs: DAY_MS });
    assert.deepEqual(parseTurboGrantPeriod({ duration: '7d' }, now), { durationMs: 7 * DAY_MS });
    assert.deepEqual(parseTurboGrantPeriod({ duration: '30d' }, now), { durationMs: 30 * DAY_MS });
    assert.deepEqual(parseTurboGrantPeriod({ duration: '365d' }, now), { durationMs: 365 * DAY_MS });
  });

  it('reads a date ahead, up to the limit', () => {
    assert.deepEqual(parseTurboGrantPeriod({ until: '2026-12-25T02:59:59.999Z' }, now), { endsAt: new Date('2026-12-25T02:59:59.999Z') });
    const last = new Date(now.getTime() + TURBO_GRANT_MAX_AHEAD_MS).toISOString();
    assert.deepEqual(parseTurboGrantPeriod({ until: last }, now), { endsAt: new Date(last) });
  });

  it('refuses anything else', () => {
    for (const body of [
      {}, { duration: '2d' }, { duration: 'toString' }, { duration: 7 }, { duration: '1d', until: '2026-12-01T00:00:00Z' },
      { until: '2026-11-29T11:00:00Z' }, { until: now.toISOString() }, { until: 'amanhã' },
      { until: new Date(now.getTime() + TURBO_GRANT_MAX_AHEAD_MS + 1).toISOString() },
    ]) assert.equal(parseTurboGrantPeriod(body, now), null, JSON.stringify(body));
  });
});
