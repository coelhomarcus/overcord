import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import { drainExternalUsage, meterExternalRequest, restoreExternalUsage, serviceOfUrl } from '../../src/integrations/externalUsage.js';

const HOUR = 3_600_000;

describe('external usage meter', () => {
  beforeEach(() => { drainExternalUsage(); });

  it('names the service of every API and CDN host, and the rest as other', () => {
    assert.equal(serviceOfUrl('https://api.steampowered.com/ISteamUser/x'), 'steam');
    assert.equal(serviceOfUrl('https://avatars.fastly.steamstatic.com/a.jpg'), 'steam');
    assert.equal(serviceOfUrl('https://steamcdn-a.akamaihd.net/x.png'), 'steam');
    assert.equal(serviceOfUrl('https://api.twitch.tv/helix/users'), 'twitch');
    assert.equal(serviceOfUrl('https://static-cdn.jtvnw.net/x.jpg'), 'twitch');
    assert.equal(serviceOfUrl('https://avatars.githubusercontent.com/u/1'), 'github');
    assert.equal(serviceOfUrl('https://api.myanimelist.net/v2/users/a'), 'myanimelist');
    assert.equal(serviceOfUrl('https://images.igdb.com/igdb/x.jpg'), 'igdb');
    assert.equal(serviceOfUrl('https://notsteampowered.com/'), 'other');
    assert.equal(serviceOfUrl('not a url'), 'other');
  });

  it('sums requests, failures, rate limits and bytes per hour, service and purpose', () => {
    const at = Date.UTC(2026, 10, 29, 10, 15);
    meterExternalRequest('https://api.steampowered.com/a', 'api', 'ok', 100, at);
    meterExternalRequest('https://api.steampowered.com/b', 'api', 'failed', 0, at + 1000);
    meterExternalRequest('https://api.steampowered.com/c', 'api', 'rate_limited', 0, at + 2000);
    meterExternalRequest('https://avatars.steamstatic.com/a.jpg', 'media', 'ok', 5000, at);
    meterExternalRequest('https://api.steampowered.com/d', 'api', 'ok', 50, at + HOUR);
    const buckets = drainExternalUsage().sort((a, b) => a.hour.getTime() - b.hour.getTime() || a.purpose.localeCompare(b.purpose));
    assert.deepEqual(buckets.map(({ hour, service, purpose, requests, failures, rateLimited, bytes }) => [hour.toISOString(), service, purpose, requests, failures, rateLimited, bytes]), [
      ['2026-11-29T10:00:00.000Z', 'steam', 'api', 3, 2, 1, 100],
      ['2026-11-29T10:00:00.000Z', 'steam', 'media', 1, 0, 0, 5000],
      ['2026-11-29T11:00:00.000Z', 'steam', 'api', 1, 0, 0, 50],
    ]);
    assert.deepEqual(drainExternalUsage(), [], 'a drain starts afresh');
  });

  it('puts back what a failed write drained, adding to what came since', () => {
    const at = Date.UTC(2026, 10, 29, 10);
    meterExternalRequest('https://api.github.com/users/a', 'api', 'ok', 10, at);
    const lost = drainExternalUsage();
    meterExternalRequest('https://api.github.com/users/b', 'api', 'ok', 5, at);
    restoreExternalUsage(lost);
    const [bucket] = drainExternalUsage();
    assert.equal(bucket?.requests, 2);
    assert.equal(bucket?.bytes, 15);
  });
});
