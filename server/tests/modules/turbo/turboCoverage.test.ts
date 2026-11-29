import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { coverageEnd, coverageStart, nextGrantStart } from '../../../src/modules/turbo/turboCoverage.js';

const now = new Date('2026-11-29T12:00:00Z');
const at = (iso: string) => new Date(iso);
const period = (startsAt: string, endsAt: string) => ({ startsAt: at(startsAt), endsAt: at(endsAt) });

describe('Turbo coverage', () => {
  it('has no Turbo without grants', () => {
    assert.equal(coverageEnd([], now), null);
    assert.equal(nextGrantStart([], now).toISOString(), now.toISOString());
  });

  it('runs until the end of the grant in progress', () => {
    assert.equal(coverageEnd([period('2026-11-28T12:00:00Z', '2026-11-30T12:00:00Z')], now)?.toISOString(), '2026-11-30T12:00:00.000Z');
  });

  it('a grant that already ended gives nothing', () => {
    assert.equal(coverageEnd([period('2026-11-01T00:00:00Z', '2026-11-29T12:00:00Z')], now), null);
  });

  it('chains a grant that starts where the current one ends, in any order', () => {
    const periods = [period('2026-11-30T12:00:00Z', '2026-12-07T12:00:00Z'), period('2026-11-29T00:00:00Z', '2026-11-30T12:00:00Z')];
    assert.equal(coverageEnd(periods, now)?.toISOString(), '2026-12-07T12:00:00.000Z');
    assert.equal(nextGrantStart(periods, now).toISOString(), '2026-12-07T12:00:00.000Z');
  });

  it('stops at a gap: a grant that starts later does not count yet', () => {
    const periods = [period('2026-11-29T00:00:00Z', '2026-11-30T00:00:00Z'), period('2026-12-01T00:00:00Z', '2026-12-08T00:00:00Z')];
    assert.equal(coverageEnd(periods, now)?.toISOString(), '2026-11-30T00:00:00.000Z');
    assert.equal(coverageEnd([period('2026-12-01T00:00:00Z', '2026-12-08T00:00:00Z')], now), null);
  });

  it('an overlapping grant extends only as far as it reaches', () => {
    const periods = [period('2026-11-29T00:00:00Z', '2026-12-05T00:00:00Z'), period('2026-11-29T06:00:00Z', '2026-12-01T00:00:00Z')];
    assert.equal(coverageEnd(periods, now)?.toISOString(), '2026-12-05T00:00:00.000Z');
  });

  it('starts where the chain of grants running now began', () => {
    const chained = [period('2026-11-30T12:00:00Z', '2026-12-07T12:00:00Z'), period('2026-11-28T00:00:00Z', '2026-11-30T12:00:00Z')];
    assert.equal(coverageStart(chained, now)?.toISOString(), '2026-11-28T00:00:00.000Z');
    // a stretch that ended before a gap does not count
    const afterGap = [period('2026-11-01T00:00:00Z', '2026-11-10T00:00:00Z'), period('2026-11-29T00:00:00Z', '2026-12-01T00:00:00Z')];
    assert.equal(coverageStart(afterGap, now)?.toISOString(), '2026-11-29T00:00:00.000Z');
    assert.equal(coverageStart([period('2026-12-01T00:00:00Z', '2026-12-08T00:00:00Z')], now), null);
    assert.equal(coverageStart([], now), null);
  });
});
