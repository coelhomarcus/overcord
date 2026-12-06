import { useTranslation } from 'react-i18next';
import { ChatCircleIcon, SpeakerHighIcon, UserIcon } from '@/shared/ui/icons';
import { useId, useMemo } from 'react';
import type { ReactNode } from 'react';

import { RowMenu, RowMenuButton } from '@/shared/RowMenu';
import { useRowMenu } from '@/shared/hooks/useRowMenu';
import { DropdownMenuItem } from '@/shared/ui/primitives/dropdown-menu';
import { Avatar } from '@/shared/Avatar';
import { Button } from '@/shared/ui/primitives/button';
import { EmptyState } from '@/shared/ui/empty-state';
import { useRoom, useRoomState } from '@/state/RoomContext';
import { useCallRoster } from '@/features/calls/callRoster';
import type { RosterParticipant } from '@/features/calls/callRoster';
import type { Conversation, Participant, ServerSummary } from '@/shared/types/protocol';
import { UserStatusDot } from '@/features/status/UserStatus';
import { ServerIcon } from '@/shared/ui/ServerIcon';

interface ActiveCall { conversation: Conversation; friends: RosterParticipant[] }

type CallMember = Pick<Participant, 'userId' | 'displayName' | 'avatar' | 'avatarPoster' | 'avatarColor'>;
type Person = { userId: string; displayName: string; avatar: string; avatarPoster?: string; avatarColor: string };

export function ActiveNowPanel({ onOpenProfile }: { onOpenProfile: (userId: string) => void }) {
  const { t } = useTranslation('shell');
  const { conversations, servers, friendUserIds, openCall, activeCallConversationId } = useRoom('conversations', 'servers', 'friendUserIds', 'openCall', 'activeCallConversationId');
  const { me } = useRoomState('me');
  const roster = useCallRoster();

  const calls = useMemo(() => {
    const byConversation = new Map<string, ActiveCall>();
    for (const participant of roster.values()) {
      const conversationId = participant.callConversationId;
      if (!conversationId || !friendUserIds.has(participant.userId)) continue;
      const conversation = conversations.find((c) => c.id === conversationId);
      if (!conversation) continue;
      const entry = byConversation.get(conversationId) ?? { conversation, friends: [] };
      if (!entry.friends.some((f) => f.userId === participant.userId)) entry.friends.push(participant);
      byConversation.set(conversationId, entry);
    }
    return [...byConversation.values()].sort((a, b) => b.friends.length - a.friends.length);
  }, [roster, conversations, friendUserIds]);

  // Everyone in the call, not only friends: whoever else is there, and you
  // when you are in it too (you are not among the participants)
  const members = useMemo(() => {
    const byConversation = new Map<string, CallMember[]>();
    const add = (conversationId: string, member: CallMember) => {
      const list = byConversation.get(conversationId) ?? [];
      if (!list.some((m) => m.userId === member.userId)) list.push(member);
      byConversation.set(conversationId, list);
    };
    for (const { conversation, friends } of calls) friends.forEach((friend) => add(conversation.id, friend));
    for (const participant of roster.values()) {
      if (participant.callConversationId && byConversation.has(participant.callConversationId)) add(participant.callConversationId, participant);
    }
    if (activeCallConversationId && byConversation.has(activeCallConversationId) && me.userId) {
      add(activeCallConversationId, { userId: me.userId, displayName: me.displayName, avatar: me.avatar, avatarPoster: me.avatarPoster, avatarColor: me.avatarColor });
    }
    return byConversation;
  }, [calls, roster, me, activeCallConversationId]);

  return (
    <aside aria-label={t('activeNow')} className="flex w-[360px] flex-none flex-col overflow-y-auto border-l border-border-subtle px-4 py-4">
      <h2 className="mb-4 text-heading font-bold text-text-primary">{t('activeNow')}</h2>
      {calls.length === 0 ? (
        <EmptyState size="compact" illustration="speaker" title={t('quietNow')} description={t('quietNowHelp')} />
      ) : (
        <ul className="flex flex-col gap-4">
          {calls.map(({ conversation, friends }) => {
            const server = conversation.serverId ? servers.find((s) => s.id === conversation.serverId) ?? null : null;
            return (
              <CallCard
                key={conversation.id}
                conversation={conversation}
                server={server}
                friends={friends}
                members={members.get(conversation.id) ?? friends}
                joined={activeCallConversationId === conversation.id}
                onJoin={() => openCall(conversation.id)}
                onOpenProfile={onOpenProfile}
              />
            );
          })}
        </ul>
      )}
    </aside>
  );
}

/** A card's top: who, with their status, a line under the name, and a picture at the end. Opens their
 * profile, and right-click (or a long press) gives their menu. */
function CardHeader({ person, title, subtitle, trailing, onOpenProfile }: {
  person: Person;
  title: string;
  subtitle: ReactNode;
  trailing?: ReactNode;
  onOpenProfile: (userId: string) => void;
}) {
  const { t } = useTranslation('shell');
  const subtitleId = useId();
  const menu = useRowMenu();
  const { openDirect, requestChatView, friendUserIds } = useRoom('openDirect', 'requestChatView', 'friendUserIds');
  return (
    <div {...menu.rowProps} className="group/activity-row relative">
      <button
        {...menu.primaryProps}
        type="button"
        onClick={() => onOpenProfile(person.userId)}
        aria-label={t('viewProfileOf', { name: person.displayName })}
        aria-describedby={subtitleId}
        className="cutout-subtle flex w-full items-center gap-3 bg-fill-subtle px-4 py-3 text-left transition-colors focus-ring focus-visible:ring-inset hover:cutout-active hover:bg-fill-active"
      >
        <span className="relative flex-none">
          <Avatar id={person.userId} name={person.displayName} avatar={person.avatar} poster={person.avatarPoster} avatarColor={person.avatarColor} size={32} />
          <UserStatusDot userId={person.userId} className="absolute -right-0.5 -bottom-0.5 size-3.5 border-[3px] text-(--cutout)" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-label font-semibold text-text-primary">{title}</span>
          <span id={subtitleId} className="block truncate text-caption text-text-muted">{subtitle}</span>
        </span>
        {trailing}
      </button>
      <RowMenuButton menu={menu} name={person.displayName}
        className="sr-only right-1 top-2 size-6 bg-surface-400 focus-visible:not-sr-only focus-visible:absolute" />
      <RowMenu menu={menu}>
        <DropdownMenuItem onClick={() => onOpenProfile(person.userId)}><UserIcon size={16} />{t('viewProfile')}</DropdownMenuItem>
        {friendUserIds.has(person.userId) && (
          <DropdownMenuItem onClick={() => { openDirect(person.userId); requestChatView(); }}>
            <ChatCircleIcon size={16} />{t('message')}
          </DropdownMenuItem>
        )}
      </RowMenu>
    </div>
  );
}

/** A voice call with friends in it: who leads it, where it is, everyone in it, and the way in. */
function CallCard({ conversation, server, friends, members, joined, onJoin, onOpenProfile }: {
  conversation: Conversation;
  server: ServerSummary | null;
  friends: RosterParticipant[];
  members: CallMember[];
  joined: boolean;
  onJoin: () => void;
  onOpenProfile: (userId: string) => void;
}) {
  const { t } = useTranslation('shell');
  const lead = friends[0]!;
  const place = server ? conversation.title : t('privateCall');
  return (
    <li className="cutout overflow-hidden rounded-lg border border-border-subtle bg-surface-app">
      <CardHeader
        person={lead}
        title={friends.length > 1 ? t('andMore', { name: lead.displayName, count: friends.length - 1 }) : lead.displayName}
        subtitle={server ? server.name : t('inYourCall')}
        trailing={server ? <ServerIcon id={server.id} name={server.name} icon={server.icon} size={32} /> : undefined}
        onOpenProfile={onOpenProfile}
      />
      <section aria-label={t('voiceCallAt', { place })} className="flex items-center gap-3 px-4 py-3">
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5 text-label font-semibold text-text-primary">
            <SpeakerHighIcon size={16} weight="fill" aria-hidden className="flex-none text-green" />
            <span className="truncate">{place}</span>
          </span>
          <span data-testid="call-members" className="mt-2 flex -space-x-1.5">
            {members.slice(0, 6).map((member) => (
              <Avatar key={member.userId} id={member.userId} name={member.displayName} avatar={member.avatar} poster={member.avatarPoster} avatarColor={member.avatarColor} size={24} className="ring-2 ring-surface-app" />
            ))}
            {members.length > 6 && (
              <span className="grid h-6 min-w-6 place-items-center rounded-full bg-surface-300 px-1 text-micro font-semibold text-text-secondary ring-2 ring-surface-app">
                +{members.length - 6}
              </span>
            )}
          </span>
        </span>
        <Button type="button" size="sm" variant={joined ? 'secondary' : 'default'} onClick={onJoin} className="flex-none">
          {joined ? t('viewCall') : t('joinVoiceCall')}
        </Button>
      </section>
    </li>
  );
}
