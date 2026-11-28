import { ChecksIcon, TrashIcon, TrayIcon } from '@/shared/ui/icons';
import { useState } from 'react';

import { Popover, PopoverContent, PopoverTrigger } from '@/shared/ui/primitives/popover';
import { buttonVariants } from '@/shared/ui/primitives/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/primitives/tooltip';
import { cn } from '@/shared/lib/utils';
import { Tabs, TabsIndicator, TabsList, TabsTrigger } from '@/shared/ui/primitives/tabs';
import { SavedMessagesPanel } from '@/features/saved/SavedMessagesPanel';
import { NotificationList } from './NotificationList';
import { useNotificationActions } from './useNotificationActions';
import { NotificationStateProvider } from './NotificationStateProvider';
import { useHasNotificationState } from './useUnreadNotifications';
import { plural } from '@/shared/lib/plural';

const INBOX_ACTION = 'grid size-9 flex-none place-items-center rounded-lg border border-border-control bg-bg-control text-text-primary transition-colors hover:bg-bg-control-hover disabled:pointer-events-none disabled:opacity-50';

export function NotificationBell({ collapsed = false, onNavigate }: { collapsed?: boolean; onNavigate?: () => void }) {
  const hasState = useHasNotificationState();
  if (!hasState) return <NotificationStateProvider><NotificationBellContent collapsed={collapsed} onNavigate={onNavigate} /></NotificationStateProvider>;
  return <NotificationBellContent collapsed={collapsed} onNavigate={onNavigate} />;
}

function NotificationBellContent({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const { unread, error, dismiss, select, markAll, clearAll } = useNotificationActions();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'notifications' | 'saved'>('notifications');

  const label = unread > 0 ? plural(unread, `Caixa de Entrada, ${unread} não lida`, `Caixa de Entrada, ${unread} não lidas`) : 'Caixa de Entrada';

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        aria-label={label}
        className={collapsed
          ? 'relative grid size-7 place-items-center rounded-md text-text-secondary transition-colors hover:text-text-primary aria-expanded:text-text-strong'
          : cn(buttonVariants({ variant: 'ghost', size: 'icon-sm' }), 'relative flex-none text-text-secondary hover:text-text-primary')}
      >
        <TrayIcon size={20} weight="fill" />
        {unread > 0 && <span aria-hidden data-testid="unread-dot" className="absolute right-1 top-1 size-2 rounded-full bg-primary" />}
      </PopoverTrigger>
      {/* Discord's inbox: a dark panel under the title bar, its title with the
          tray, and square actions on the right */}
      <PopoverContent side="bottom" align="end" sideOffset={6} className="w-[min(30rem,calc(100vw-1.5rem))] gap-0 rounded-[12px] border-border-default bg-bg-modal p-0">
        <div className="flex items-center gap-2 border-b border-border-default px-4 py-4">
          <TrayIcon size={24} weight="fill" className="flex-none text-text-primary" aria-hidden />
          <h2 className="flex-1 select-none text-heading font-bold text-text-strong">Caixa de Entrada</h2>
          {tab === 'notifications' && (<>
          <Tooltip>
            <TooltipTrigger
              aria-label="Marcar todas como lidas"
              disabled={unread === 0}
              onClick={markAll}
              className={INBOX_ACTION}
            >
              <ChecksIcon size={18} weight="fill" />
            </TooltipTrigger>
            <TooltipContent side="bottom">Marcar todas como lidas</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger
              aria-label="Limpar tudo"
              onClick={clearAll}
              className={cn(INBOX_ACTION, 'hover:text-red-text')}
            >
              <TrashIcon size={18} weight="fill" />
            </TooltipTrigger>
            <TooltipContent side="bottom">Limpar tudo</TooltipContent>
          </Tooltip>
          </>)}
        </div>
        {/* Discord keeps saved messages in the inbox, one tab over */}
        <Tabs value={tab} onValueChange={(value) => setTab(value as typeof tab)} className="border-b border-border-default px-3 py-2">
          <TabsList className="h-9">
            <TabsIndicator />
            <TabsTrigger value="notifications" className="h-7">Notificações</TabsTrigger>
            <TabsTrigger value="saved" className="h-7">Salvas</TabsTrigger>
          </TabsList>
        </Tabs>
        {tab === 'notifications' ? (
          <>
            {error && <p role="alert" className="mx-3 mt-3 rounded-md bg-red/12 px-2.5 py-1.5 text-label text-red-text">Não foi possível atualizar. Tente de novo.</p>}
            <div className="p-2">
              <NotificationList onSelect={(entry) => { setOpen(false); select(entry); onNavigate?.(); }} onDismiss={dismiss} />
            </div>
          </>
        ) : (
          <div className="max-h-[min(32rem,calc(100dvh-10rem))] overflow-y-auto p-3">
            <SavedMessagesPanel onNavigate={() => { setOpen(false); onNavigate?.(); }} />
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
