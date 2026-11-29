import { ActivityIcon } from '@/features/activity/ActivityLine';
import { playedAgo } from '@/features/activity/activityTime';
import { useServerNow } from '@/features/activity/serverClock';
import { widgetDuration } from './widgetDuration';
import type { WidgetData } from './connectionsTypes';
import { plural } from '@/shared/lib/plural';

type ActivityData = Extract<WidgetData, { kind: 'activity-top' | 'activity-recent' | 'activity-summary' }>;

function RecentActivity({ items }: { items: Extract<ActivityData, { kind: 'activity-recent' }>['items'] }) {
  const now = useServerNow(60_000);
  return (
    <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      {items.map((item) => {
        return (
          <li key={item.key} className="flex min-w-0 items-center gap-2 rounded-lg bg-bg-tertiary p-2">
            <ActivityIcon activity={item} size={36} />
            <div className="min-w-0">
              <p className="truncate text-label font-semibold" title={item.name}>{item.name}</p>
              <time className="block text-caption text-text-muted" dateTime={item.lastPlayedAt}>{playedAgo(now - Date.parse(item.lastPlayedAt))}</time>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function ActivityWallWidget({ data }: { data: ActivityData }) {
  const duration = (ms: number) => ms > 0 && ms < 60_000 ? 'Menos de 1 min' : widgetDuration(ms);
  const empty = 'items' in data ? !data.items.length : data.total === 0;
  if (empty) return (
    <div className="rounded-lg bg-bg-tertiary px-3 py-3 text-label text-text-muted">
      <p className="font-semibold text-text-primary">Nenhuma atividade ainda</p>
      <p>Só o aplicativo do Overcord para computador registra tempo de jogo e uso de aplicativos.</p>
    </div>
  );
  if (data.kind === 'activity-recent') return <RecentActivity items={data.items} />;
  if (data.kind === 'activity-top') return (
    <ol className="flex flex-col gap-2">
      {data.items.map((item) => (
        <li key={item.key} className="flex items-center gap-2 rounded-lg bg-bg-tertiary p-2">
          <ActivityIcon activity={item} size={32} />
          <span className="min-w-0 flex-1 truncate text-label font-semibold" title={item.name}>{item.name}</span>
          <span className="flex-none text-caption text-text-muted">{duration(item.milliseconds)}</span>
        </li>
      ))}
    </ol>
  );
  return (
    <dl className="grid grid-cols-[repeat(auto-fit,minmax(7rem,1fr))] gap-2">
      <div className="rounded-lg bg-bg-tertiary p-3">
        <dt className="text-caption text-text-muted">Tempo total</dt>
        <dd className="font-semibold">{duration(data.total)}</dd>
      </div>
      <div className="rounded-lg bg-bg-tertiary p-3">
        <dt className="text-caption text-text-muted">Maior sequência</dt>
        <dd className="font-semibold">{plural(data.longestStreak, `${data.longestStreak} dia`, `${data.longestStreak} dias`)}</dd>
      </div>
      {data.favorite && (
        <div className="min-w-0 rounded-lg bg-bg-tertiary p-3">
          <dt className="text-caption text-text-muted">Jogo favorito</dt>
          <dd className="truncate font-semibold" title={data.favorite}>{data.favorite}</dd>
        </div>
      )}
    </dl>
  );
}
