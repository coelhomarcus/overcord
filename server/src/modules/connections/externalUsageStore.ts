import { sql } from 'drizzle-orm';
import { db } from '../../db/client.js';
import { externalApiUsage } from '../../db/schema.js';
import { drainExternalUsage, restoreExternalUsage } from '../../integrations/externalUsage.js';
import { logger } from '../../lib/logger.js';

const log = logger.child({ component: 'external-usage' });

/** How often the counts go to the database. A crash loses at most this much; a deploy flushes on the way out. */
export const EXTERNAL_USAGE_FLUSH_MS = 60_000;

let flushing: Promise<void> | null = null;

/** Adds what was counted since the last flush to the hourly rows. Every instance adds its own share
 * to the same row, so the totals are the instance's sum. A failed write keeps the counts for the next one. */
export function flushExternalUsage(): Promise<void> {
  if (flushing) return flushing;
  const buckets = drainExternalUsage();
  if (!buckets.length) return Promise.resolve();
  const t = externalApiUsage;
  flushing = db.insert(t).values(buckets.map(({ hour, service, purpose, requests, failures, rateLimited, bytes }) => ({
    hour, service, purpose, requests, failures, rateLimited, bytes,
  }))).onConflictDoUpdate({
    target: [t.hour, t.service, t.purpose],
    set: {
      requests: sql`${t.requests} + excluded.requests`,
      failures: sql`${t.failures} + excluded.failures`,
      rateLimited: sql`${t.rateLimited} + excluded.rate_limited`,
      bytes: sql`${t.bytes} + excluded.bytes`,
    },
  }).then(() => undefined, (err: unknown) => {
    restoreExternalUsage(buckets);
    log.error('failed to record external API usage', err);
  }).finally(() => { flushing = null; });
  return flushing;
}
