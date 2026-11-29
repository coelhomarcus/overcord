// Counts what the server asks of third-party services: one entry per HTTP request, by service and
// purpose, with the bytes that came back. A leaf module with no database, so every integration can
// call it; modules/connections/externalUsageStore.ts drains it into `external_api_usage` by the hour.

export const EXTERNAL_SERVICES = ['steam', 'twitch', 'github', 'myanimelist', 'igdb', 'steamgriddb', 'other'] as const;
export type ExternalService = (typeof EXTERNAL_SERVICES)[number];
/** `api`: data (profiles, games, streams); `media`: the pictures and videos the media proxy fetches. */
export type ExternalPurpose = 'api' | 'media';
export type ExternalOutcome = 'ok' | 'failed' | 'rate_limited';

// by registrable domain, so every API and CDN host of a service lands on it
const DOMAINS: Array<[string, ExternalService]> = [
  ['steampowered.com', 'steam'], ['steamcommunity.com', 'steam'], ['steamstatic.com', 'steam'], ['steamcdn-a.akamaihd.net', 'steam'],
  ['twitch.tv', 'twitch'], ['jtvnw.net', 'twitch'],
  ['github.com', 'github'], ['githubusercontent.com', 'github'],
  ['myanimelist.net', 'myanimelist'],
  ['igdb.com', 'igdb'],
  ['steamgriddb.com', 'steamgriddb'],
];

export function serviceOfUrl(url: string): ExternalService {
  let host: string;
  try { host = new URL(url).hostname.toLowerCase(); } catch { return 'other'; }
  for (const [domain, service] of DOMAINS) if (host === domain || host.endsWith(`.${domain}`)) return service;
  return 'other';
}

interface UsageCounts { requests: number; failures: number; rateLimited: number; bytes: number }
export interface UsageBucket extends UsageCounts { hour: Date; service: ExternalService; purpose: ExternalPurpose }

const HOUR_MS = 60 * 60 * 1000;
let pending = new Map<string, UsageBucket>();

/** Records one finished request. `bytes` is the body read, 0 for a failure. Never throws. */
export function meterExternalRequest(url: string, purpose: ExternalPurpose, outcome: ExternalOutcome, bytes = 0, now = Date.now()): void {
  const service = serviceOfUrl(url);
  const hour = new Date(Math.floor(now / HOUR_MS) * HOUR_MS);
  const key = `${hour.getTime()}|${service}|${purpose}`;
  let bucket = pending.get(key);
  if (!bucket) {
    bucket = { hour, service, purpose, requests: 0, failures: 0, rateLimited: 0, bytes: 0 };
    pending.set(key, bucket);
  }
  bucket.requests++;
  if (outcome === 'failed') bucket.failures++;
  if (outcome === 'rate_limited') { bucket.failures++; bucket.rateLimited++; }
  if (Number.isFinite(bytes) && bytes > 0) bucket.bytes += bytes;
}

/** Hands over everything counted since the last drain and starts afresh. */
export function drainExternalUsage(): UsageBucket[] {
  const drained = [...pending.values()];
  pending = new Map();
  return drained;
}

/** Puts back buckets whose write failed, so the next flush carries them. */
export function restoreExternalUsage(buckets: UsageBucket[]): void {
  for (const bucket of buckets) {
    const key = `${bucket.hour.getTime()}|${bucket.service}|${bucket.purpose}`;
    const current = pending.get(key);
    if (!current) { pending.set(key, { ...bucket }); continue; }
    current.requests += bucket.requests;
    current.failures += bucket.failures;
    current.rateLimited += bucket.rateLimited;
    current.bytes += bucket.bytes;
  }
}
