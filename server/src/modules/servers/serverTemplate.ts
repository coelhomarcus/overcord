import { DEFAULT_EVERYONE_PERMISSIONS } from './permissions.js';

export type ChannelType = 'text' | 'voice';

interface TemplateChannel {
  name: string;
  type: ChannelType;
}

interface TemplateCategory {
  name: string;
  channels: TemplateChannel[];
}

export interface ServerTemplate {
  everyonePermissions: number;
  categories: TemplateCategory[];
}

/** The layout every new server starts with — and the one each legacy group
 * was migrated into (migration 0043 writes the same names and positions in
 * SQL; `bun run db:rehearse` fails if the two drift apart). The first text
 * channel is where a migrated group's history lands, the first voice channel
 * is where its call moved. */
export function defaultServerTemplate(): ServerTemplate {
  return {
    everyonePermissions: DEFAULT_EVERYONE_PERMISSIONS,
    categories: [
      { name: 'Canais de texto', channels: [{ name: 'geral', type: 'text' }] },
      { name: 'Canais de voz', channels: [{ name: 'Geral', type: 'voice' }] },
    ],
  };
}
