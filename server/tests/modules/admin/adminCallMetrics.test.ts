import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { adminMetricsDays } from '../../../src/modules/admin/adminCallMetrics.js';

describe('adminMetricsDays', () => {
  it('covers today and the six previous calendar days in Belém', () => {
    const beforeMidnight = adminMetricsDays(new Date('2026-12-01T02:59:59Z'));
    const afterMidnight = adminMetricsDays(new Date('2026-12-01T03:00:00Z'));
    assert.deepEqual(beforeMidnight, [
      '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29', '2026-11-30',
    ]);
    assert.deepEqual(afterMidnight, [...beforeMidnight.slice(1), '2026-12-01']);
  });

  it('covers 30 calendar days ending today in Belém when asked', () => {
    const days = adminMetricsDays(new Date('2026-12-01T03:00:00Z'), 30);
    assert.equal(days.length, 30);
    assert.equal(days[0], '2026-11-02');
    assert.equal(days.at(-1), '2026-12-01');
  });
});
