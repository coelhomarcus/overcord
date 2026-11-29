// The Wall as `GET /api/admin/users/:id/profile` sends it: the same shapes the app's profile
// receives (web/src/features/profile/connectionsTypes.ts). Keep the two in step.
import type { ConnectionProvider } from '@/features/admin/adminApi';

interface MediaItem { id: string; title: string; url: string; imageUrl: string | null }
interface CalendarDay { date: string; count: number; level: number }
export interface ActivityHistoryItem { key: string; kind: 'playing' | 'using'; name: string; icon: string | null; lastPlayedAt: string }
export interface GameItem {
  igdbId: number; name: string; slug: string; coverImageId: string | null; releaseYear: number | null; url: string; imageUrl: string | null;
}

type ActivityPeriod = 7 | 30;

export type WidgetData =
  | { kind: 'list'; items: MediaItem[] }
  | { kind: 'games'; items: GameItem[] }
  | { kind: 'github-profile'; login: string; name: string | null; avatarUrl: string | null; repositories: number; followers: number; following: number }
  | { kind: 'github-calendar'; total: number; days: CalendarDay[] }
  | { kind: 'activity-top'; items: Array<Omit<ActivityHistoryItem, 'lastPlayedAt'> & { milliseconds: number }> }
  | { kind: 'activity-recent'; items: ActivityHistoryItem[] }
  | { kind: 'activity-summary'; total: number; longestStreak: number; favorite: string | null }
  | { kind: 'steam-games'; items: Array<MediaItem & { minutes: number }> }
  | { kind: 'steam-profile'; name: string; avatarUrl: string | null; level: number; owned: number; currentGame: string | null;
      items?: { background: { imageUrl: string | null; webmUrl: string | null; mp4Url: string | null } | null; avatarFrameUrl: string | null; animatedAvatarUrl: string | null } }
  | { kind: 'twitch-live'; login: string; name: string; avatarUrl: string | null; lastStreamAt: string | null;
      stream: { title: string; game: string | null; viewers: number; imageUrl: string | null } | null; status: 'live' | 'offline' | 'unknown';
      offlineImageUrl?: string | null }
  | { kind: 'twitch-vods'; items: Array<MediaItem & { createdAt: string; seconds: number }> };

const WIDGET_NAME: Record<string, string> = {
  'mal-recent-anime': 'Atividade recente de animes',
  'github-profile': 'Perfil do GitHub',
  'github-calendar': 'Contribuições no GitHub',
  'igdb-favorite-game': 'Jogo favorito',
  'igdb-liked-games': 'Jogos que eu gosto',
  'igdb-playing-games': 'Jogos em rotação',
  'igdb-wishlist-games': 'Quero jogar',
  'activity-top': 'Mais jogados',
  'activity-recent': 'Jogando recentemente',
  'activity-summary': 'Resumo de atividade',
  'steam-recent': 'Jogados recentemente (Steam)',
  'steam-top': 'Mais jogados entre os recentes (Steam)',
  'steam-profile': 'Perfil Steam',
  'twitch-live': 'Twitch',
  'twitch-vods': 'Últimos VODs',
};

export const widgetName = (type: string): string => WIDGET_NAME[type] ?? type;

interface WallConnection {
  id: string; provider: ConnectionProvider; value: string; url: string; syncError: string | null;
}
export interface WallWidget { connection: WallConnection | null; type: string; data: WidgetData | null; period?: ActivityPeriod; hidden?: boolean }
export interface WallResponse { widgets: WallWidget[] }

export const isFavoriteGame = (type: string) => type === 'igdb-favorite-game';
