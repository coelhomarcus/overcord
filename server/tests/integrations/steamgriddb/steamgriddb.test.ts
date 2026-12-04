import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ConnectionFetchError, type RequestJson } from '../../../src/integrations/connectionHttp.js';
import { createSteamGridDbClient } from '../../../src/integrations/steamgriddb/steamgriddb.js';

function fake(answer: (url: string) => unknown) {
  const calls: { url: string; init?: RequestInit }[] = [];
  const request: RequestJson = async (url, init) => {
    calls.push({ url, init });
    const value = answer(url);
    if (value instanceof Error) throw value;
    return value;
  };
  return { request, calls };
}

describe('SteamGridDB adapter', () => {
  it('finds banner grids by Steam app id in the Steam header proportions', async () => {
    const small = { width: 460, height: 215, url: 'https://cdn2.steamgriddb.com/grid/small.png' };
    const large = { width: 920, height: 430, url: 'https://cdn2.steamgriddb.com/grid/large.png' };
    const api = fake(() => ({ success: true, data: [
      { ...small, width: 600, height: 900 },
      { ...small, nsfw: true }, { ...small, humor: true }, { ...small, epilepsy: true },
      { ...small, url: 'https://cdn2.steamgriddb.com:444/grid/foreign.png' },
      { ...small, url: 'https://evil.example/grid/banner.png' }, small, small, large,
    ] }));
    const client = createSteamGridDbClient({ apiKey: 'k', request: api.request });
    assert.deepEqual(await client.steamBanners(3764200), [small.url, large.url]);
    const url = new URL(api.calls[0]!.url);
    assert.equal(`${url.origin}${url.pathname}`, 'https://www.steamgriddb.com/api/v2/grids/steam/3764200');
    assert.deepEqual(Object.fromEntries(url.searchParams), { types: 'static', nsfw: 'false', humor: 'false', epilepsy: 'false', dimensions: '460x215,920x430' });
    assert.deepEqual(api.calls[0]!.init?.headers, { Authorization: 'Bearer k', Accept: 'application/json' });
  });

  it('treats an unknown game as none and passes on other failures', async () => {
    const missing = createSteamGridDbClient({ apiKey: 'k', request: fake(() => new ConnectionFetchError('not_found')).request });
    assert.deepEqual(await missing.steamBanners(1), []);
    const limited = createSteamGridDbClient({ apiKey: 'k', request: fake(() => new ConnectionFetchError('rate_limited', 1000)).request });
    await assert.rejects(limited.steamBanners(1), (error) => error instanceof ConnectionFetchError && error.code === 'rate_limited');
    const broken = createSteamGridDbClient({ apiKey: 'k', request: fake(() => ({ success: false, errors: ['nope'] })).request });
    await assert.rejects(broken.steamBanners(1), (error) => error instanceof ConnectionFetchError && error.code === 'invalid_response');
  });

  it('asks nothing without a key or for a bad id', async () => {
    const api = fake(() => ({ success: true, data: [] }));
    assert.equal(createSteamGridDbClient({ apiKey: '', request: api.request }).configured, false);
    await assert.rejects(createSteamGridDbClient({ apiKey: '', request: api.request }).steamBanners(1));
    assert.deepEqual(await createSteamGridDbClient({ apiKey: 'k', request: api.request }).steamBanners(0), []);
    assert.equal(api.calls.length, 0);
  });
});
