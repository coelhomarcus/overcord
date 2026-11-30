import { BellSlashIcon, PersonFeedbackIcon, PhoneIcon, PlusIcon, UsersIcon, XIcon } from '@/shared/ui/icons';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';

import { ActiveFill } from '@/shared/ui/active-fill';
import { RowMenu, RowMenuButton } from '@/shared/RowMenu';
import { useRowMenu } from '@/shared/hooks/useRowMenu';
import { EmptyState } from '@/shared/ui/empty-state';
import { Button } from '@/shared/ui/primitives/button';
import { Sidebar } from '@/shared/ui/motion/sidebar';
import { useSidebar } from '@/shared/ui/motion/sidebar-context';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/primitives/tooltip';
import { Avatar } from '@/shared/Avatar';
import { cn } from '@/shared/lib/utils';
import { useContentLocation } from '@/shared/lib/contentLocation';
import { CountBadge } from '@/shared/CountBadge';
import { useRoom, useRoomState } from '@/state/RoomContext';
import type { Conversation } from '@/shared/types/protocol';
import { ROUTES, conversationIdFromPath, isHomePath, serverIdFromPath } from '@/shared/lib/routes';
import { TurboIcon } from '@/features/turbo/TurboIcon';
import { TURBO_NAME } from '@/features/turbo/turboText';
import { useFriends } from '@/features/friends/FriendsContext';
import { useFeedbackNews } from '@/features/feedback/myFeedback';
import { ServerRail } from '@/features/servers/ServerRail';
import { ChannelList } from '@/features/servers/ChannelList';
import { DeletedUserAvatar } from '@/shared/deletedUser';
import { conversationMatchesQuery, conversationTitle, directUser, isDirectPeerDeleted } from './conversationUtils';
import { DirectMenuItems } from './DirectMenuItems';
import { OfficialTag } from '@/features/official/OfficialTag';
import { NewDirectDialog } from './NewDirectDialog';
import { StatusDot } from '@/features/status/StatusDot';
import { CustomStatusText } from '@/features/status/CustomStatusText';
import { useCustomStatus, useUserStatus } from '@/features/status/statusDisplay';
import { useUserActivity } from '@/features/activity/activityDisplay';
import { UserActivityInline } from '@/features/activity/ActivityLine';
import { StyledName } from '@/features/profile/StyledName';

function DirectRow({ conversation, active, onClick, onClose, onOpenProfile }: {
  conversation: Conversation; active: boolean; onClick: () => void; onClose: () => void; onOpenProfile: (userId: string) => void;
}) {
  const menu = useRowMenu();
  const { allUsers, badgeByConversation, notificationPolicyFor, activeCallConversationId } = useRoom('allUsers', 'badgeByConversation', 'notificationPolicyFor', 'activeCallConversationId');
  const state = useRoomState('me');
  const title = conversationTitle(conversation, state.me.userId, allUsers);
  const other = directUser(conversation, state.me.userId, allUsers);
  const unread = badgeByConversation.get(conversation.id) ?? 0;
  const muted = notificationPolicyFor({ id: conversation.id }).muted;
  const status = useUserStatus(other?.id);
  const customStatus = useCustomStatus(other?.id);
  const activity = useUserActivity(other?.id);
  const inCall = activeCallConversationId === conversation.id;
  return (
    <li {...menu.rowProps} data-conversation-id={conversation.id} data-user-id={other?.id} className="group/dm relative mx-2">
      <button
        {...menu.primaryProps}
        type="button"
        onClick={onClick}
        data-avatar-hover
        data-name-host
        aria-label={`${unread > 0 ? `${title}, ${unread} não lidas` : title}${muted ? `, Silenciado` : ''}`}
        aria-current={active ? 'page' : undefined}
        className={cn(
          'relative isolate flex w-full items-center gap-3 rounded-lg px-2 text-left focus-ring',
          inCall ? 'min-h-row-dm py-1' : 'min-h-row-dm',
          'pr-9 group-hover/dm:pr-16 group-focus-within/dm:pr-16',
          active ? 'cutout-active text-text-primary' : cn('cutout md:hover:cutout-subtle md:hover:bg-nav-hover', unread ? 'text-text-primary' : 'text-text-muted md:hover:text-text-primary'),
        )}
      >
        {active && <ActiveFill />}
        <span className="relative flex-none">
          {other
            ? <Avatar id={other.id} name={other.displayName} avatar={other.avatar} poster={other.avatarPoster} animateOnHover avatarColor={other.avatarColor} size={32} />
            : isDirectPeerDeleted(conversation, state.me.userId)
              ? <DeletedUserAvatar size={32} />
              : <span className="block size-8 rounded-full bg-fill-hover" />}
          {inCall ? (
            <span className="absolute -bottom-0.5 -right-0.5 grid size-4 place-items-center rounded-full border-[3px] border-(--cutout) bg-green text-black">
              <PhoneIcon size={10} weight="fill" />
            </span>
          ) : (
            <StatusDot status={status} className="absolute -bottom-0.5 -right-0.5 size-3.5 border-[3px] text-(--cutout)" />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex min-w-0 items-center gap-1">
            {other && title === other.displayName ? (
              <StyledName name={title} style={other.profileStyle?.name} className={cn('truncate text-body', unread ? 'font-semibold' : 'font-medium', muted && !active && !unread && 'opacity-60')} />
            ) : (
              <span className={cn('truncate text-body', unread ? 'font-semibold' : 'font-medium', muted && !active && !unread && 'opacity-60')}>{title}</span>
            )}
            {other?.official && <OfficialTag />}
            {muted && <BellSlashIcon size={14} className="flex-none text-text-muted" aria-label="Silenciado" role="img" />}
          </span>
          {inCall ? (
            <span className="block truncate text-label text-green">Em uma chamada</span>
          ) : activity && other ? (
            // what they are playing takes the custom status's place, as in the member list
            <UserActivityInline userId={other.id} />
          ) : (
            <CustomStatusText custom={customStatus} className="text-caption text-text-muted" />
          )}
        </span>
      </button>
      {unread > 0 && (
        <CountBadge decorative className="pointer-events-none absolute right-2 top-1/2 h-5 min-w-5 -translate-y-1/2 px-1.5 text-micro transition-transform duration-200 ease-out group-hover/dm:-translate-x-14 group-focus-within/dm:-translate-x-14">
          {unread > 99 ? '99+' : unread}
        </CountBadge>
      )}
      <RowMenuButton menu={menu} name={title}
        className="absolute right-2 top-1/2 size-6 -translate-y-1/2 opacity-0 group-hover/dm:opacity-100 group-focus-within/dm:opacity-100 focus-visible:opacity-100 touch-first:sr-only touch-first:focus-visible:not-sr-only" />
      <button type="button" onClick={onClose} aria-label={`Fechar a conversa com ${title}`}
        className="pointer-events-none absolute right-9 top-1/2 grid size-6 -translate-y-1/2 scale-90 place-items-center rounded-md text-text-muted opacity-0 transition-all duration-150 group-hover/dm:pointer-events-auto group-hover/dm:scale-100 group-hover/dm:opacity-100 group-focus-within/dm:pointer-events-auto group-focus-within/dm:scale-100 group-focus-within/dm:opacity-100 hover:bg-fill-hover hover:text-text-primary focus-visible:pointer-events-auto focus-visible:scale-100 focus-visible:opacity-100">
        <XIcon size={16} />
      </button>
      <RowMenu menu={menu}>
        <DirectMenuItems id={conversation.id} onClose={onClose} onOpenProfile={other ? () => onOpenProfile(other.id) : undefined} />
      </RowMenu>
    </li>
  );
}

/** Home's column: find a conversation, Friends, and the DMs. */
function DirectList({ onNavigate, onOpenProfile }: { onNavigate: () => void; onOpenProfile: (userId: string) => void }) {
  const { conversations, allUsers, closeConversation } = useRoom('conversations', 'allUsers', 'closeConversation');
  const state = useRoomState('me');
  const { pendingIncomingCount } = useFriends();
  const { isMobile } = useSidebar();
  const navigate = useNavigate();
  const { pathname } = useContentLocation();
  const [query, setQuery] = useState('');
  const [newOpen, setNewOpen] = useState(false);
  const visibleId = conversationIdFromPath(pathname);
  const directs = useMemo(
    () => conversations.filter((c) => c.type === 'direct' && conversationMatchesQuery(c, query, state.me.userId, allUsers)),
    [conversations, query, state.me.userId, allUsers],
  );
  const onFriends = pathname === ROUTES.home || pathname === ROUTES.friends;
  const onTurbo = pathname === ROUTES.turbo;
  const onFeedback = pathname === ROUTES.feedback;
  const feedbackNews = useFeedbackNews();

  function select(conversationId: string) {
    // the phone's Voltar returns to this exact entry (see ConversationPanel)
    navigate(ROUTES.direct(conversationId), { state: { from: pathname } });
    onNavigate();
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex h-header flex-none items-center border-b border-border-subtle px-2">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Encontre ou comece uma conversa"
          placeholder="Encontre ou comece uma conversa"
          className="h-8 w-full rounded-lg border border-border-default bg-surface-300 px-2 text-center text-label font-medium text-text-primary outline-none placeholder:text-text-primary focus:border-border-accent focus:text-left focus:placeholder:text-text-faint"
        />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto pb-[max(0.75rem,var(--dock-list-clearance,0px))] pt-2">
        <div className="mx-2">
          <button type="button" onClick={() => { navigate(isMobile ? ROUTES.friends : ROUTES.home); onNavigate(); }} aria-current={onFriends ? 'page' : undefined}
            className={cn('relative isolate flex h-[38px] w-full items-center gap-3 rounded-lg px-2 text-left text-body font-medium focus-ring', onFriends ? 'text-text-primary' : 'text-text-muted hover:bg-nav-hover hover:text-text-primary')}>
            {onFriends && <ActiveFill />}
            <UsersIcon size={20} weight="fill" />
            <span className="flex-1">Amigos</span>
            {pendingIncomingCount > 0 && <CountBadge className="h-4 min-w-4 px-1 text-micro">{pendingIncomingCount}</CountBadge>}
          </button>
          <button type="button" onClick={() => { navigate(ROUTES.turbo); onNavigate(); }} aria-current={onTurbo ? 'page' : undefined}
            className={cn('relative isolate mt-0.5 flex h-[38px] w-full items-center gap-3 rounded-lg px-2 text-left text-body font-medium focus-ring', onTurbo ? 'text-text-primary' : 'text-text-muted hover:bg-nav-hover hover:text-text-primary')}>
            {onTurbo && <ActiveFill />}
            <TurboIcon size={20} />
            <span className="flex-1">{TURBO_NAME}</span>
          </button>
          <button type="button" onClick={() => { navigate(ROUTES.feedback); onNavigate(); }} aria-current={onFeedback ? 'page' : undefined}
            aria-label={feedbackNews ? 'Feedback, resposta nova da equipe' : undefined}
            className={cn('relative isolate mt-0.5 flex h-[38px] w-full items-center gap-3 rounded-lg px-2 text-left text-body font-medium focus-ring', onFeedback ? 'text-text-primary' : 'text-text-muted hover:bg-nav-hover hover:text-text-primary')}>
            {onFeedback && <ActiveFill />}
            <PersonFeedbackIcon size={20} weight="fill" />
            <span className="flex-1">Feedback</span>
            {/* the team answered or moved one the author has not looked at yet */}
            {feedbackNews && <span aria-hidden className="size-2 flex-none rounded-full bg-red" />}
          </button>
        </div>
        <div aria-hidden className="mx-2 my-2 h-px bg-border-subtle" />
        <div className="group/dm-header flex h-10 items-center px-4 pt-2">
          <span className="flex-1 select-none text-label font-medium text-text-muted group-hover/dm-header:text-text-primary">Mensagens diretas</span>
          <Tooltip>
            <TooltipTrigger onClick={() => setNewOpen(true)} aria-label="Criar DM" className="text-text-secondary hover:text-text-primary"><PlusIcon size={18} /></TooltipTrigger>
            <TooltipContent>Criar DM</TooltipContent>
          </Tooltip>
        </div>
        <ul className="flex flex-col gap-0.5">
          {directs.map((conversation) => (
            <DirectRow
              key={conversation.id}
              conversation={conversation}
              active={conversation.id === visibleId}
              onClick={() => select(conversation.id)}
              onOpenProfile={onOpenProfile}
              onClose={() => { closeConversation(conversation.id); if (visibleId === conversation.id) navigate(ROUTES.home, { replace: true }); }}
            />
          ))}
        </ul>
        {directs.length === 0 && (query.trim() ? (
          <EmptyState
            size="compact"
            illustration="search"
            title="Nenhuma conversa encontrada"
            description={`Nada corresponde a “${query.trim()}”.`}
            action={<Button type="button" variant="secondary" size="sm" onClick={() => setQuery('')}>Limpar busca</Button>}
          />
        ) : (
          <EmptyState
            size="compact"
            illustration="chat"
            title="Nenhuma conversa ainda"
            description="Suas conversas aparecem aqui. Comece uma com um amigo."
            action={<Button type="button" variant="secondary" size="sm" onClick={() => setNewOpen(true)}><PlusIcon size={16} aria-hidden />Nova conversa</Button>}
          />
        ))}
      </div>
      <NewDirectDialog open={newOpen} onOpenChange={setNewOpen} onOpened={onNavigate} />
    </div>
  );
}

/** The second column: home's DMs, or the open server's channels. On a phone
 * it is the main page of the Servers/Messages tabs, drawn next to the rail. */
export function ConversationSidebar({ onOpenProfile }: { onOpenProfile: (userId: string) => void }) {
  const { servers } = useRoom('servers');
  const { isMobile, isOverlay, setOpenMobile } = useSidebar();
  const { pathname } = useContentLocation();
  const serverId = serverIdFromPath(pathname);
  const server = serverId ? servers.find((s) => s.id === serverId) ?? null : null;
  const afterNavigate = () => { if (isOverlay) setOpenMobile(false); };
  const content = server
    ? <ChannelList key={server.id} server={server} activeChannelId={conversationIdFromPath(pathname)} onNavigate={afterNavigate} onOpenProfile={onOpenProfile} />
    : <DirectList onNavigate={afterNavigate} onOpenProfile={onOpenProfile} />;

  if (isMobile) {
    // a phone shows the column as its own page, only where nothing is open
    const listPage = pathname === ROUTES.home || pathname === '/channels' || (!!serverId && !conversationIdFromPath(pathname));
    if (listPage) {
      return (
        <main aria-label={server?.name ?? 'Mensagens diretas'} className="flex min-h-0 min-w-0 flex-1 bg-bg-primary pb-[var(--mobile-navigation-height)] text-text-primary">
          <ServerRail onOpenProfile={onOpenProfile} />
          <div className="flex min-w-0 flex-1 flex-col rounded-tl-xl bg-bg-secondary">{content}</div>
        </main>
      );
    }
    // in a conversation the same list is a drawer, opened by the edge swipe
    return (
      <Sidebar ariaLabel={server?.name ?? 'Mensagens diretas'} fromRail={false} className="text-text-primary">
        <div className="flex h-full min-h-0">
          <ServerRail onOpenProfile={onOpenProfile} />
          <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-bg-secondary">{content}</div>
        </div>
      </Sidebar>
    );
  }
  return (
    <Sidebar ariaLabel={isHomePath(pathname) ? 'Mensagens diretas' : server?.name ?? 'Mensagens diretas'} className="text-text-primary" panelClassName="border-r border-border-subtle bg-surface-app">
      {content}
    </Sidebar>
  );
}
