import { useNavigate } from 'react-router';

import { buttonVariants } from '@/shared/ui/primitives/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/primitives/select';
import { friendsView } from '@/shared/lib/routes';
import type { FriendsView } from '@/shared/lib/routes';
import { cn } from '@/shared/lib/utils';
import { ActiveFill } from '@/shared/ui/active-fill';
import { CountBadge } from '@/shared/CountBadge';
import { useFriends } from './FriendsContext';
import { AppLink } from '@/shared/ui/app-link';

const VIEW_LABEL = {
  ariaLabel: 'Visualização de Amigos',
  all: 'Todos',
  online: 'Online',
  pending: 'Pendentes',
} as const;

export type FriendsHeaderLayout = 'inline' | 'row' | 'select';

const MODES = ['all', 'online', 'pending'] as const satisfies readonly FriendsView[];

/** Friend requests and server invitations both live under Pendentes. */
function useModeCounts(): Partial<Record<FriendsView, number>> {
  const { pendingIncomingCount } = useFriends();
  return { pending: pendingIncomingCount };
}

function ModeBadge({ count }: { count: number }) {
  return <CountBadge label={`${count} aguardando resposta`}>{count > 99 ? '99+' : count}</CountBadge>;
}

/** The list views, as links: the URL is the state, so Back/Forward and
 * shared links mean the same view. */
export function FriendsModeNav({ view, className }: { view: FriendsView; className?: string }) {
  const counts = useModeCounts();
  return (
    <nav aria-label="Visualização de Amigos" className={cn('flex items-center gap-2', className)}>
      {MODES.map((mode) => {
        const count = counts[mode] ?? 0;
        const current = mode === view;
        return (
          <AppLink
            key={mode}
            to={friendsView(mode)}
            aria-current={current ? 'page' : undefined}
            className={cn(
              'relative isolate flex h-8 select-none items-center gap-1.5 rounded-lg px-3 text-body font-medium focus-ring',
              current ? 'text-text-primary' : 'text-text-secondary hover:bg-nav-hover hover:text-text-primary',
            )}
          >
            {current && <ActiveFill />}
            <span>{VIEW_LABEL[mode]}</span>
            {count > 0 && mode === 'pending' && <ModeBadge count={count} />}
          </AppLink>
        );
      })}
    </nav>
  );
}

/** The same views as one labelled select, for a narrow page area. */
export function FriendsModeSelect({ view }: { view: FriendsView }) {
  const counts = useModeCounts();
  const navigate = useNavigate();
  const current = MODES.find((mode) => mode === view) ?? MODES[0];
  const text = (mode: (typeof MODES)[number]) => (counts[mode] ? `${VIEW_LABEL[mode]} (${counts[mode]})` : VIEW_LABEL[mode]);
  return (
    <Select value={current} onValueChange={(next) => next && navigate(friendsView(next as FriendsView), { replace: true })}>
      <SelectTrigger aria-label="Visualização de Amigos" className="w-full">
        <SelectValue>{() => text(current)}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        {MODES.map((mode) => <SelectItem key={mode} value={mode}>{text(mode)}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}

/** "Adicionar amigo": an accent pill beside the views, which turns into
 * accent text on its own page. */
export function AddFriendButton({ active }: { active: boolean }) {
  return (
    <AppLink
      to={friendsView('add')}
      aria-current={active ? 'page' : undefined}
      aria-label="Adicionar amigo"
      className={cn(buttonVariants({ size: 'default' }), 'text-body', active && 'bg-transparent text-accent-text hover:bg-transparent')}
    >
      <span>Adicionar amigo</span>
    </AppLink>
  );
}
