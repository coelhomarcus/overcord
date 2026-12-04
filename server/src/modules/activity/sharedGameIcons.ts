import { inArray } from 'drizzle-orm';
import { db } from '../../db/client.js';
import { activityGameIcons } from '../../db/schema.js';
import { normalizeQuery } from '../games/gameSearch.js';

export interface SharedIconSource {
  /** The stored icon id of each key that has one (`activity_game_icons`). */
  iconIds(gameKeys: string[]): Promise<Map<string, string>>;
}

export const databaseSharedIconSource: SharedIconSource = {
  async iconIds(gameKeys) {
    if (gameKeys.length === 0) return new Map();
    const rows = await db.select({ key: activityGameIcons.key, iconId: activityGameIcons.iconId })
      .from(activityGameIcons).where(inArray(activityGameIcons.key, gameKeys));
    return new Map(rows.flatMap((row) => (row.iconId ? [[row.key, row.iconId] as const] : [])));
  },
};

const STEAM_KEY = /^steam:(\d{1,10})$/;

function activityIconUrl(iconId: string): string {
  return `/api/activity/icons/${iconId}.webp`;
}

/** The key used by stored icons: a Steam game by its app id,
 * any other game or an app by its name. */
export function sharedIconKey(activity: { key: string; kind: string; name: string }): string | null {
  if (activity.kind !== 'playing' && activity.kind !== 'using') return null;
  const steam = activity.kind === 'playing' ? Number(STEAM_KEY.exec(activity.key)?.[1]) : 0;
  if (steam) return `steam:${steam}`;
  const name = normalizeQuery(activity.name.replace(/\s+/g, ' ').trim().slice(0, 64));
  if (!name) return null;
  return activity.kind === 'using' ? `app:${name}` : `name:${name}`;
}

/** The activities with their own shared icon where they have one. Never throws: when the icons cannot be
 * read, the reported ones are shown. */
export async function withSharedIcons<T extends { key: string; kind: string; name: string; icon: string | null }>(
  items: T[],
  source: SharedIconSource = databaseSharedIconSource,
): Promise<T[]> {
  const keys = items.map(sharedIconKey);
  const wanted = [...new Set(keys.filter((key): key is string => key !== null))];
  if (wanted.length === 0) return items;
  const found = await source.iconIds(wanted).catch((error: unknown) => {
    console.error('[activity] could not read the shared game icons', error);
    return new Map<string, string>();
  });
  return items.map((item, i) => {
    const iconId = keys[i] ? found.get(keys[i]) : undefined;
    const icon = iconId ? activityIconUrl(iconId) : item.icon;
    return icon === item.icon ? item : { ...item, icon };
  });
}
