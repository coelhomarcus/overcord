import { useRef, useState } from 'react';
import type { ComponentType, CSSProperties } from 'react';
import { useReducedMotion } from 'motion/react';
import { useElementWidth } from '@/shared/hooks/useElementWidth';
import { useNow } from '@/shared/hooks/useNow';
import { LOCALE } from '@/shared/lib/locale';
import { plural } from '@/shared/lib/plural';
import { cn } from '@/shared/lib/utils';
import { AppWindowIcon, BookOpenIcon, GameControllerIcon, UserIcon, UsersIcon } from '@/shared/ui/icons';
import { BrandIcon } from './brandLogos';
import type { LinkKind } from './profileLinks';
import { isFavoriteGame, widgetName, type ActivityHistoryItem, type GameItem, type WallWidget, type WidgetData } from './wallTypes';

// The Wall's widgets as a visitor sees them in the app (web/src/features/profile/WallWidgetCard.tsx and
// the widgets it draws), read-only: the owner's editing controls are not part of a preview.

const SERVICE_BRAND: Partial<Record<string, { kind: LinkKind; name: string }>> = {
  github: { kind: 'github', name: 'GitHub' }, myanimelist: { kind: 'myanimelist', name: 'MyAnimeList' },
  steam: { kind: 'steam', name: 'Steam' }, twitch: { kind: 'twitch', name: 'Twitch' },
};
const IGDB = { kind: 'igdb', name: 'IGDB' } as const;

const number = (value: number) => value.toLocaleString(LOCALE);

function duration(milliseconds: number): string {
  const minutes = Math.round(milliseconds / 60_000);
  const unit = minutes < 60 ? 'minute' : 'hour';
  return new Intl.NumberFormat(LOCALE, { style: 'unit', unit, maximumFractionDigits: 1 }).format(unit === 'hour' ? minutes / 60 : minutes);
}

const DAY = 86_400_000;
function playedAgo(elapsedMs: number): string {
  const ms = Math.max(0, elapsedMs);
  if (ms < 60_000) return 'Agora há pouco';
  if (ms < 3_600_000) return `${Math.floor(ms / 60_000)} min atrás`;
  if (ms < DAY) return `${Math.floor(ms / 3_600_000)}h atrás`;
  if (ms < 7 * DAY) return `${Math.floor(ms / DAY)}d atrás`;
  if (ms < 30 * DAY) return `Há ${Math.floor(ms / (7 * DAY))} sem.`;
  if (ms < 365 * DAY) return `Há ${Math.floor(ms / (30 * DAY))} m.`;
  return `Há ${Math.floor(ms / (365 * DAY))} a.`;
}

function WidgetMessage({ children }: { children: string }) {
  return <p role="status" className="rounded-lg bg-bg-tertiary px-3 py-3 text-label text-text-muted">{children}</p>;
}

function WidgetHeader({ title, account }: { title: string; account?: { kind: LinkKind; username?: string; href: string; label: string } }) {
  return (
    <header className="flex min-w-0 items-center justify-between gap-3">
      <h3 className="min-w-0 truncate text-body font-semibold">{title}</h3>
      {account && (
        <a href={account.href} target="_blank" rel="noreferrer" aria-label={account.label}
          className="flex max-w-[55%] min-w-0 flex-none items-center gap-1.5 rounded-full bg-bg-tertiary px-2.5 py-1 text-caption font-medium text-text-primary transition-colors hover:bg-fill-hover focus-ring">
          <span aria-hidden className="flex flex-none"><BrandIcon kind={account.kind} size={14} /></span>
          {account.username && <span aria-hidden className="truncate">@{account.username}</span>}
        </a>
      )}
    </header>
  );
}

// ---- covers -------------------------------------------------------------------

interface Cover { id: string; title: string; url: string; imageUrl: string | null }
const GAME_ASPECT = 'aspect-[264/352]';
const ANIME_ASPECT = 'aspect-[2/3]';
const COVER_BOX = 'flex w-full items-center justify-center overflow-hidden rounded-lg bg-bg-tertiary shadow-sm transition-shadow duration-100';

function CoverFace({ item }: { item: Cover }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  return item.imageUrl && item.imageUrl !== failedUrl
    ? <img src={item.imageUrl} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFailedUrl(item.imageUrl)} className="size-full object-cover transition-transform duration-200 ease-out-expo motion-safe:group-hover:scale-105" />
    : <span aria-hidden className="line-clamp-4 px-1 text-center text-caption text-text-muted">{item.title}</span>;
}

function CoverLink({ item, aspect }: { item: Cover; aspect: string }) {
  return (
    <a href={item.url} target="_blank" rel="noreferrer" aria-label={item.title} title={item.title} className={`group ${COVER_BOX} ${aspect} focus-ring`}>
      <CoverFace item={item} />
    </a>
  );
}

const gameCover = (game: GameItem): Cover => ({ id: String(game.igdbId), title: game.name, url: game.url, imageUrl: game.imageUrl });

function GameCovers({ type, games }: { type: string; games: GameItem[] }) {
  if (isFavoriteGame(type)) {
    const game = games[0];
    if (!game) return null;
    return (
      <div className="flex w-full min-w-0 items-center gap-4">
        <div className="w-28 flex-none sm:w-32"><CoverLink item={gameCover(game)} aspect={GAME_ASPECT} /></div>
        <div className="min-w-0">
          <p className="text-title font-semibold [overflow-wrap:anywhere]">{game.name}</p>
          {game.releaseYear && <p className="text-body text-text-secondary">{game.releaseYear}</p>}
        </div>
      </div>
    );
  }
  return (
    <ul className="grid w-full grid-cols-4 gap-2">
      {games.slice(0, 8).map((game) => <li key={game.igdbId} className="min-w-0"><CoverLink item={gameCover(game)} aspect={GAME_ASPECT} /></li>)}
    </ul>
  );
}

// ---- GitHub -------------------------------------------------------------------

const STATS = [
  { key: 'repositories', label: 'Repositórios', icon: BookOpenIcon },
  { key: 'followers', label: 'Seguidores', icon: UsersIcon },
  { key: 'following', label: 'Seguindo', icon: UserIcon },
] as const satisfies ReadonlyArray<{ key: 'repositories' | 'followers' | 'following'; label: string; icon: ComponentType<{ size?: number }> }>;

const LEVEL_STRENGTH = [0, 25, 45, 70, 100];
const CELL_GAP = 3;
const TARGET_CELL = 10;

function levelStyle(level: number, accent: string): CSSProperties | undefined {
  const strength = LEVEL_STRENGTH[level] ?? 0;
  if (strength === 0) return undefined;
  return { backgroundColor: strength === 100 ? accent : `color-mix(in srgb, ${accent} ${strength}%, transparent)` };
}

function ContributionCalendar({ days, accent }: { days: { date: string; count: number; level: number }[]; accent: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const width = useElementWidth(ref);
  const weeks: ({ date: string; count: number; level: number } | null)[][] = [];
  if (days.length) {
    const offset = new Date(`${days[0]!.date}T12:00:00Z`).getUTCDay();
    const cells = [...Array<null>(offset).fill(null), ...days];
    for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  }
  const fit = width > 0 ? Math.max(1, Math.floor((width + CELL_GAP) / (TARGET_CELL + CELL_GAP))) : weeks.length;
  const visible = weeks.slice(-fit);
  return (
    <div ref={ref} className="w-full min-w-0">
      <div dir="ltr" role="group" aria-label="Calendário de contribuições do GitHub"
        style={{ gridTemplateColumns: `repeat(${Math.max(visible.length, 1)}, minmax(0, 1fr))`, gap: CELL_GAP }}
        className="grid w-full grid-flow-col grid-rows-7">
        {visible.flat().map((day, index) => {
          if (!day) return <span key={`blank-${index}`} aria-hidden />;
          const label = `${new Date(`${day.date}T12:00:00Z`).toLocaleDateString(LOCALE, { timeZone: 'UTC' })}: ${number(day.count)} contribuições`;
          const style = levelStyle(day.level, accent);
          return <span key={day.date} title={label} aria-label={label} role="img" style={style} className={cn('aspect-square rounded-[3px]', !style && 'bg-fill-hover')} />;
        })}
      </div>
      <div aria-hidden className="mt-3 flex items-center justify-end gap-1.5 text-caption text-text-muted">
        <span>Menos</span>
        {LEVEL_STRENGTH.map((_, level) => <span key={level} style={levelStyle(level, accent)} className={cn('size-2.5 rounded-[3px]', level === 0 && 'bg-fill-hover')} />)}
        <span>Mais</span>
      </div>
    </div>
  );
}

// ---- activity -----------------------------------------------------------------

function ActivityIcon({ activity, size }: { activity: Pick<ActivityHistoryItem, 'kind' | 'icon'>; size: number }) {
  const [failed, setFailed] = useState(false);
  const Fallback = activity.kind === 'playing' ? GameControllerIcon : AppWindowIcon;
  return (
    <span className={cn('flex flex-none items-center justify-center overflow-hidden text-text-muted', size > 24 ? 'rounded-lg' : 'rounded')} style={{ width: size, height: size }}>
      {activity.icon && !failed
        ? <img src={activity.icon} alt="" className="size-full object-cover" onError={() => setFailed(true)} />
        : <Fallback size={Math.round(size * 0.6)} aria-hidden />}
    </span>
  );
}

type ActivityData = Extract<WidgetData, { kind: 'activity-top' | 'activity-recent' | 'activity-summary' }>;

function ActivityWidget({ data }: { data: ActivityData }) {
  const now = useNow();
  const time = (ms: number) => (ms > 0 && ms < 60_000 ? 'Menos de 1 min' : duration(ms));
  const empty = 'items' in data ? !data.items.length : data.total === 0;
  if (empty) return (
    <div className="rounded-lg bg-bg-tertiary px-3 py-3 text-label text-text-muted">
      <p className="font-semibold text-text-primary">Nenhuma atividade ainda</p>
      <p>Só o aplicativo do Overcord para computador registra tempo de jogo e uso de aplicativos.</p>
    </div>
  );
  if (data.kind === 'activity-recent') return (
    <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      {data.items.map((item) => (
        <li key={item.key} className="flex min-w-0 items-center gap-2 rounded-lg bg-bg-tertiary p-2">
          <ActivityIcon activity={item} size={36} />
          <div className="min-w-0">
            <p className="truncate text-label font-semibold" title={item.name}>{item.name}</p>
            <time className="block text-caption text-text-muted" dateTime={item.lastPlayedAt}>{playedAgo(now - Date.parse(item.lastPlayedAt))}</time>
          </div>
        </li>
      ))}
    </ul>
  );
  if (data.kind === 'activity-top') return (
    <ol className="flex flex-col gap-2">
      {data.items.map((item) => (
        <li key={item.key} className="flex items-center gap-2 rounded-lg bg-bg-tertiary p-2">
          <ActivityIcon activity={item} size={32} />
          <span className="min-w-0 flex-1 truncate text-label font-semibold" title={item.name}>{item.name}</span>
          <span className="flex-none text-caption text-text-muted">{time(item.milliseconds)}</span>
        </li>
      ))}
    </ol>
  );
  return (
    <dl className="grid grid-cols-[repeat(auto-fit,minmax(7rem,1fr))] gap-2">
      <div className="rounded-lg bg-bg-tertiary p-3"><dt className="text-caption text-text-muted">Tempo total</dt><dd className="font-semibold">{time(data.total)}</dd></div>
      <div className="rounded-lg bg-bg-tertiary p-3"><dt className="text-caption text-text-muted">Maior sequência</dt><dd className="font-semibold">{plural(data.longestStreak, `${data.longestStreak} dia`, `${data.longestStreak} dias`)}</dd></div>
      {data.favorite && <div className="min-w-0 rounded-lg bg-bg-tertiary p-3"><dt className="text-caption text-text-muted">Jogo favorito</dt><dd className="truncate font-semibold" title={data.favorite}>{data.favorite}</dd></div>}
    </dl>
  );
}

// ---- Steam --------------------------------------------------------------------

const RING_COLORS = ['#9b9b9b', '#c02942', '#d95b43', '#fecc23', '#467a3c', '#4e8ddb', '#7652c9', '#c252c9', '#542437', '#997c52'] as const;
const steamLevelColor = (level: number) => RING_COLORS[Math.floor(Math.max(0, level) / 10) % RING_COLORS.length]!;
const AVATAR_PX = 64;
const FRAME_SCALE = 1.22;
const ART_CLASS = 'absolute inset-0 -z-10 size-full object-cover object-top';

function SteamMiniProfile({ data, title, profile }: {
  data: Extract<WidgetData, { kind: 'steam-profile' }>;
  title: string;
  profile?: { href: string; label: string };
}) {
  const reduceMotion = useReducedMotion();
  const { items } = data;
  const background = items?.background ?? null;
  // under reduced motion the loop gives way to its still picture, as in the app
  const avatar = items?.animatedAvatarUrl && !reduceMotion ? items.animatedAvatarUrl : data.avatarUrl;
  const frame = items?.avatarFrameUrl && !reduceMotion ? items.avatarFrameUrl : null;
  const video = !reduceMotion && background && (background.webmUrl || background.mp4Url);
  const art = Boolean(background);
  return (
    <article aria-label={title}
      className={cn('relative isolate flex w-full min-w-0 flex-col overflow-hidden rounded-xl', art ? 'bg-black text-white' : 'border border-border-strong bg-bg-secondary text-text-primary')}>
      {background && (video
        ? <video aria-hidden tabIndex={-1} autoPlay muted loop playsInline disablePictureInPicture poster={background.imageUrl ?? undefined} className={ART_CLASS}>
          {background.webmUrl && <source src={background.webmUrl} type="video/webm" />}
          {background.mp4Url && <source src={background.mp4Url} type="video/mp4" />}
        </video>
        : background.imageUrl && <img src={background.imageUrl} alt="" loading="lazy" className={ART_CLASS} />)}
      {art && <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-b from-black/10 via-black/30 to-black/75" />}
      <span aria-hidden className={cn('absolute top-3 right-3', art ? 'text-white/70' : 'text-text-muted')}><BrandIcon kind="steam" size={16} /></span>
      <div className="flex items-center gap-4 p-4 pr-10">
        <div className="relative flex-none" style={{ width: AVATAR_PX, height: AVATAR_PX }}>
          {avatar ? <img src={avatar} alt="" loading="lazy" className="size-full object-cover" /> : <div className="size-full bg-bg-secondary" />}
          {frame && <img src={frame} alt="" loading="lazy" className="pointer-events-none absolute top-1/2 left-1/2 max-w-none -translate-x-1/2 -translate-y-1/2"
            style={{ width: `${FRAME_SCALE * 100}%`, height: `${FRAME_SCALE * 100}%` }} />}
        </div>
        <div className={cn('min-w-0', art && '[text-shadow:0_1px_2px_rgb(0_0_0/0.8)]')}>
          <p className="truncate text-title font-semibold" title={data.name}>
            {profile ? <a href={profile.href} target="_blank" rel="noreferrer" aria-label={profile.label} className="rounded-sm hover:underline focus-ring">{data.name}</a> : data.name}
          </p>
          {data.currentGame && <p className={cn('truncate text-label', art ? 'text-white/85' : 'text-text-muted')}>{`Jogava ${data.currentGame} na última sincronização`}</p>}
        </div>
      </div>
      <dl className={cn('flex items-center gap-4 px-4 py-3', art ? 'bg-black/55 backdrop-blur-sm' : 'border-t border-border-subtle')}>
        <div className="flex min-w-0 flex-row-reverse items-center justify-end gap-2">
          <dt className={cn('truncate text-label', art ? 'text-white/85' : 'text-text-muted')}>Nível Steam</dt>
          <dd className="flex size-8 flex-none items-center justify-center rounded-full border-2 text-label font-semibold" style={{ borderColor: steamLevelColor(data.level) }}>{number(data.level)}</dd>
        </div>
        <div className="ml-auto flex min-w-0 flex-col-reverse text-right">
          <dt className={cn('truncate text-caption', art ? 'text-white/75' : 'text-text-muted')}>Jogos na biblioteca</dt>
          <dd className="font-semibold">{number(data.owned)}</dd>
        </div>
      </dl>
    </article>
  );
}

// ---- Twitch -------------------------------------------------------------------

const OVERLAY_CHIP = 'pointer-events-none absolute rounded bg-black/75 px-1.5 py-0.5 text-caption font-medium tabular-nums text-white';
const TWITCH_STATUS: Record<'live' | 'offline' | 'unknown', string> = { live: 'Ao vivo', offline: 'Offline', unknown: 'Status da transmissão indisponível' };

function clockDuration(totalSeconds: number): string {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const pad = (value: number) => String(value).padStart(2, '0');
  return hours ? `${hours}:${pad(minutes)}:${pad(totalSeconds % 60)}` : `${minutes}:${pad(totalSeconds % 60)}`;
}

function ChannelAvatar({ src, live, label }: { src: string | null; live: boolean; label: string }) {
  const ring = live && 'ring-2 ring-red ring-offset-2 ring-offset-bg-secondary';
  return (
    <div className={cn('relative flex-none', live && 'mb-1.5')}>
      {src ? <img src={src} alt="" loading="lazy" className={cn('size-12 rounded-full object-cover', ring)} /> : <div className={cn('size-12 rounded-full bg-bg-tertiary', ring)} />}
      {live && <span aria-hidden className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 rounded-sm bg-red px-1 py-px text-micro font-bold whitespace-nowrap text-white uppercase">{label}</span>}
    </div>
  );
}

/** The app plays a live channel in Twitch's own player; the panel shows the stream's thumbnail in its place. */
function TwitchChannel({ data }: { data: Extract<WidgetData, { kind: 'twitch-live' }> }) {
  const { status, stream } = data;
  const label = TWITCH_STATUS[status];
  if (status === 'live' && stream) return (
    <div className="flex flex-col gap-3">
      <a href={`https://www.twitch.tv/${data.login}`} target="_blank" rel="noreferrer" className="relative block aspect-video overflow-hidden rounded-lg bg-bg-tertiary focus-ring">
        {stream.imageUrl && <img src={stream.imageUrl} alt="" loading="lazy" className="size-full object-cover" />}
        <span aria-hidden className={`${OVERLAY_CHIP} top-2 left-2 bg-red font-semibold uppercase`}>{label}</span>
      </a>
      <div className="flex min-w-0 items-start gap-3">
        <ChannelAvatar src={data.avatarUrl} live label={label} />
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 text-label font-semibold break-words" title={stream.title}>{stream.title}</p>
          <p className="truncate text-caption font-medium text-text-secondary">{data.name}</p>
          <p className="flex min-w-0 items-center gap-1.5 text-caption text-text-muted">
            {stream.game && <><span className="truncate">{stream.game}</span><span aria-hidden>·</span></>}
            <span className="flex flex-none items-center gap-1">
              <span aria-hidden className="size-1.5 rounded-full bg-red" />
              {plural(stream.viewers, `${number(stream.viewers)} espectador`, `${number(stream.viewers)} espectadores`)}
            </span>
          </p>
        </div>
      </div>
    </div>
  );
  const banner = status === 'offline' ? data.offlineImageUrl : null;
  const lastStream = status === 'offline' && data.lastStreamAt
    ? `Última transmissão em ${new Date(data.lastStreamAt).toLocaleDateString(LOCALE, { dateStyle: 'medium' })}` : null;
  return (
    <div className="flex flex-col gap-3">
      {banner && (
        <div className="relative aspect-video overflow-hidden rounded-lg bg-bg-tertiary">
          <img src={banner} alt="" loading="lazy" className="size-full object-cover" />
          <span aria-hidden className={`${OVERLAY_CHIP} top-2 left-2 font-semibold uppercase`}>{label}</span>
        </div>
      )}
      <div className="flex min-w-0 items-center gap-3">
        <ChannelAvatar src={data.avatarUrl} live={false} label={label} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-label font-semibold" title={data.name}>{data.name}</p>
          <p className="text-caption break-words text-text-muted">{label}{lastStream && <> · {lastStream}</>}</p>
        </div>
      </div>
    </div>
  );
}

function TwitchVods({ data }: { data: Extract<WidgetData, { kind: 'twitch-vods' }> }) {
  if (!data.items.length) return <p className="text-label text-text-muted">Nenhum item público disponível.</p>;
  return (
    <ul className="grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-3">
      {data.items.map((item) => {
        const createdAt = new Date(item.createdAt);
        return (
          <li key={item.id} className="min-w-0">
            <a href={item.url} target="_blank" rel="noreferrer" title={item.title} className="group flex min-w-0 flex-col gap-1.5 rounded-lg focus-ring">
              <div className={`relative ${COVER_BOX} aspect-video`}>
                {item.imageUrl
                  ? <img src={item.imageUrl} alt="" loading="lazy" className="size-full object-cover transition-transform duration-200 ease-out-expo motion-safe:group-hover:scale-105" />
                  : <span aria-hidden className="text-text-muted"><BrandIcon kind="twitch" size={20} /></span>}
                <span aria-hidden className={`${OVERLAY_CHIP} top-1.5 left-1.5`}>{clockDuration(item.seconds)}</span>
              </div>
              <span className="min-w-0">
                <span className="line-clamp-2 text-label font-medium break-words group-hover:underline">{item.title}</span>
                <time dateTime={item.createdAt} className="block text-caption text-text-muted">{createdAt.toLocaleDateString(LOCALE, { day: 'numeric', month: 'short' })}</time>
              </span>
            </a>
          </li>
        );
      })}
    </ul>
  );
}

// ---- the card -----------------------------------------------------------------

/** `accent` is the profile owner's highlight colour, which the GitHub calendar draws with. */
export function WallWidgetCard({ widget, accent }: { widget: WallWidget; accent: string }) {
  const { connection, data } = widget;
  const brand = connection ? SERVICE_BRAND[connection.provider] : IGDB;
  const name = widgetName(widget.type);
  const showAccountName = widget.type !== 'steam-recent' && widget.type !== 'steam-top';
  const accountLabel = connection && brand ? `${brand.name}, @${connection.value}` : '';
  if (data?.kind === 'steam-profile') {
    return <SteamMiniProfile data={data} title={name} profile={connection ? { href: connection.url, label: accountLabel } : undefined} />;
  }
  return (
    <article className="flex w-full min-w-0 flex-col gap-4 rounded-xl border border-border-strong bg-bg-secondary p-4">
      <WidgetHeader title={name} account={connection && brand
        ? { kind: brand.kind, username: showAccountName ? connection.value : undefined, href: connection.url, label: accountLabel } : undefined} />
      {widget.period && <p className="text-caption text-text-muted">{`Últimos ${widget.period} dias`}</p>}
      {!data && <WidgetMessage>{widget.hidden
        ? 'Oculto no perfil enquanto o compartilhamento de atividade estiver desativado.'
        : connection?.syncError ? 'Não foi possível carregar os dados deste widget.' : 'Os dados aparecerão após a primeira sincronização.'}</WidgetMessage>}
      {(data?.kind === 'activity-top' || data?.kind === 'activity-recent' || data?.kind === 'activity-summary') && <ActivityWidget data={data} />}
      {data?.kind === 'steam-games' && (data.items.length === 0 ? <p className="text-label text-text-muted">Nenhum item público disponível.</p> : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {data.items.map((item) => (
            <li key={item.id} className="min-w-0">
              <CoverLink item={item} aspect="aspect-[460/215]" />
              <p className="mt-1 truncate text-label font-medium" title={item.title}>{item.title}</p>
              <p className="text-caption text-text-muted">{duration(item.minutes * 60_000)}</p>
            </li>
          ))}
        </ul>
      ))}
      {data?.kind === 'twitch-live' && <TwitchChannel data={data} />}
      {data?.kind === 'twitch-vods' && <TwitchVods data={data} />}
      {data?.kind === 'list' && (data.items.length === 0
        ? <WidgetMessage>Nenhum item público disponível.</WidgetMessage>
        : <ul className="grid w-full grid-cols-4 gap-2">{data.items.slice(0, 8).map((item) => <li key={item.id} className="min-w-0"><CoverLink item={item} aspect={ANIME_ASPECT} /></li>)}</ul>)}
      {data?.kind === 'games' && (data.items.length === 0 ? <WidgetMessage>Nenhum jogo escolhido ainda.</WidgetMessage> : <GameCovers type={widget.type} games={data.items} />)}
      {data?.kind === 'github-profile' && (
        <div className="flex w-full flex-col gap-4">
          <div className="flex items-center gap-3">
            {data.avatarUrl && <img src={data.avatarUrl} alt="" loading="lazy" referrerPolicy="no-referrer" className="size-16 flex-none rounded-full" />}
            <div className="min-w-0">
              <p className="truncate text-title font-semibold">{data.name ?? data.login}</p>
              <p className="truncate text-body font-medium text-text-secondary">@{data.login}</p>
            </div>
          </div>
          <dl className="grid w-full grid-cols-3 gap-2 text-center">{STATS.map(({ key, label, icon: Icon }) => (
            <div key={key} className="min-w-0 rounded-lg bg-bg-tertiary px-2 py-2.5">
              <dd className="flex items-center justify-center gap-1.5 text-title font-semibold"><span aria-hidden className="flex flex-none text-text-muted"><Icon size={16} /></span><span className="truncate">{number(data[key])}</span></dd>
              <dt className="mt-0.5 truncate text-caption text-text-muted">{label}</dt>
            </div>
          ))}</dl>
        </div>
      )}
      {data?.kind === 'github-calendar' && (
        <div className="flex w-full flex-col gap-3">
          <div>
            <p className="text-title font-semibold">{number(data.total)}</p>
            <p className="text-caption text-text-muted">{`${number(data.total)} contribuições nos últimos 12 meses`}</p>
          </div>
          <ContributionCalendar days={data.days} accent={accent} />
        </div>
      )}
      {connection?.syncError && data && (
        <footer className="mt-auto"><p className="rounded-lg bg-bg-tertiary px-3 py-2 text-caption text-text-muted">A última sincronização falhou. Exibindo os últimos dados disponíveis.</p></footer>
      )}
    </article>
  );
}
