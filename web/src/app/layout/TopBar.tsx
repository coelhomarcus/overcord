import { PersonFeedbackIcon, UsersIcon } from '@/shared/ui/icons';
import { cn } from '@/shared/lib/utils';
import { useContentLocation } from '@/shared/lib/contentLocation';
import { ROUTES, isHomePath } from '@/shared/lib/routes';
import { NotificationBell } from '@/features/notifications/NotificationBell';
import { SupportButton } from '@/features/support/SupportButton';
import { ServerIcon } from '@/shared/ui/ServerIcon';
import type { ServerSummary } from '@/shared/types/protocol';
import { OvercordMark } from '@/shared/ui/OvercordMark';
import { TurboIcon } from '@/features/turbo/TurboIcon';
import { TURBO_NAME } from '@/features/turbo/turboText';

/**
 * Discord's window title strip: where you are, centred, and Support and the
 * inbox on the right.
 */
export function TopBar({ className, title, server }: { className?: string; title?: string; server: ServerSummary | null }) {
  const { pathname } = useContentLocation();
  const onFriends = pathname === ROUTES.home || pathname === ROUTES.friends;
  const onTurbo = pathname === ROUTES.turbo;
  const onFeedback = pathname === ROUTES.feedback;
  const label = server ? server.name : onFriends ? 'Amigos' : onTurbo ? TURBO_NAME : onFeedback ? 'Feedback' : isHomePath(pathname) ? 'Mensagens diretas' : title ?? 'Overcord';
  return (
    <header className={cn('relative h-titlebar flex-none items-center justify-center bg-surface-rail px-3', className)}>
      <span className="flex min-w-0 items-center gap-2 text-label font-medium text-text-primary">
        {server ? <ServerIcon id={server.id} name={server.name} icon={server.icon} size={18} /> : onFriends ? <UsersIcon size={18} weight="fill" /> : onTurbo ? <TurboIcon size={18} /> : onFeedback ? <PersonFeedbackIcon size={18} weight="fill" /> : <OvercordMark className="size-4 text-logo" />}
        <span className="truncate">{label}</span>
      </span>
      <span className="absolute inset-y-0 right-0 flex items-center pr-2">
        <span className="flex items-center gap-0.5"><SupportButton /><NotificationBell collapsed /></span>
      </span>
    </header>
  );
}
