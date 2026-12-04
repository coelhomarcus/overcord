import { ConnectionFetchError, fetchConnectionJson, imageUrl, list, record, type RequestJson } from '../connectionHttp.js';

const API_BASE = 'https://www.steamgriddb.com/api/v2';
const STEAMGRIDDB_IMAGE_HOST = 'cdn2.steamgriddb.com';
const ARTWORK_FILTERS = { types: 'static', nsfw: 'false', humor: 'false', epilepsy: 'false' };
const BANNER_DIMENSIONS = ['460x215', '920x430'];
const BANNER_FILTERS = new URLSearchParams({ ...ARTWORK_FILTERS, dimensions: BANNER_DIMENSIONS.join(',') }).toString();
export interface SteamGridDbClient {
  /** false without an API key: nothing is requested. */
  readonly configured: boolean;
  steamBanners(appId: number): Promise<string[]>;
}

/** The `data` of a `{ success, data }` answer. */
function data(value: unknown): unknown {
  const body = record(value);
  if (body.success !== true) throw new ConnectionFetchError('invalid_response');
  return body.data;
}

function parseBanners(value: unknown): string[] {
  const banners = new Set<string>();
  for (const item of list(value)) {
    if (!item || typeof item !== 'object') continue;
    const { url, width, height, nsfw, humor, epilepsy } = item as Record<string, unknown>;
    if (nsfw === true || humor === true || epilepsy === true) continue;
    if (typeof width !== 'number' || typeof height !== 'number' || !BANNER_DIMENSIONS.includes(`${width}x${height}`)) continue;
    const banner = imageUrl(url, STEAMGRIDDB_IMAGE_HOST);
    if (banner && !new URL(banner).port) banners.add(banner);
  }
  return [...banners];
}

export function createSteamGridDbClient(options: { apiKey: string; request?: RequestJson }): SteamGridDbClient {
  const { apiKey, request = fetchConnectionJson } = options;
  const configured = Boolean(apiKey);

  async function get(path: string): Promise<unknown> {
    if (!configured) throw new ConnectionFetchError('unavailable');
    return data(await request(`${API_BASE}${path}`, { headers: { Authorization: `Bearer ${apiKey}`, Accept: 'application/json' } }));
  }

  /** What SteamGridDB does not have answers 404, which is an answer, not a failure. */
  async function orNotFound<T>(read: () => Promise<T>, missing: T): Promise<T> {
    try {
      return await read();
    } catch (error) {
      if (error instanceof ConnectionFetchError && error.code === 'not_found') return missing;
      throw error;
    }
  }

  const validId = (id: number) => Number.isSafeInteger(id) && id > 0;

  return {
    configured,
    async steamBanners(appId) {
      if (!validId(appId)) return [];
      return orNotFound(async () => parseBanners(await get(`/grids/steam/${appId}?${BANNER_FILTERS}`)), []);
    },
  };
}
