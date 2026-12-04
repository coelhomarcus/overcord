// Steam's banner and profile item addresses on its public CDN.

export const STEAM_ASSET_HOST = 'shared.fastly.steamstatic.com';
const STORE_ASSET_BASE = `https://${STEAM_ASSET_HOST}/store_item_assets/steam/apps/`;

export function steamHeaderUrl(appId: number): string {
  return `${STORE_ASSET_BASE}${appId}/header.jpg`;
}

export function steamHeaderAppId(url: string): number | null {
  if (!url.startsWith(STORE_ASSET_BASE)) return null;
  const match = /^([1-9]\d{0,9})\/header\.jpg$/.exec(url.slice(STORE_ASSET_BASE.length));
  return match ? Number(match[1]) : null;
}

/** A Points Shop item equipped on a profile (background, frame, animated avatar), from the path
 * `IPlayerService/GetProfileItemsEquipped` gives (`items/<app id>/<file>`), or null for any other path
 * or a file type the caller did not ask for. */
export function steamItemUrl(path: unknown, extensions: readonly string[]): string | null {
  if (typeof path !== 'string') return null;
  const match = /^items\/\d{1,10}\/[A-Za-z0-9_-]{1,128}\.([a-z0-9]{2,4})$/.exec(path);
  return match && extensions.includes(match[1]!) ? `https://${STEAM_ASSET_HOST}/community_assets/images/${path}` : null;
}
