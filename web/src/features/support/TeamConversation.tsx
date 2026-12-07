import { useTranslation } from 'react-i18next';
import type { CSSProperties, ReactNode } from 'react';
import { Avatar } from '@/shared/Avatar';
import { OvercordMark } from '@/shared/ui/OvercordMark';
import { formatTime } from '@/shared/lib/formatChatTime';
import { useTimeFormat } from '@/shared/lib/timeFormat';
import { cn } from '@/shared/lib/utils';
import { useRoomState } from '@/state/RoomContext';
import { getTeamName } from './supportText';

// A support conversation with the Overcord team, drawn the way
// the chat draws messages (features/chat/MessageRow.tsx): an avatar and a name over each run of
// messages, the text under them, so talking to the team reads like talking to anyone else here.

/** The team's avatar: the Overcord mark on the accent. */
function TeamAvatar() {
  return (
    <span aria-hidden className="mt-0.5 grid size-10 place-items-center rounded-full bg-accent-primary text-white">
      <OvercordMark className="size-[22px]" />
    </span>
  );
}

/** One message of the conversation; `continued` leaves out the avatar and name of the run it carries on. */
export function TeamConversationMessage({ fromTeam, at, pending, continued, children }: {
  fromTeam: boolean;
  at: string;
  pending?: boolean;
  continued?: boolean;
  children: ReactNode;
}) {
  const { t: translateUi } = useTranslation('support');
  const { me } = useRoomState('me');
  const timeFormat = useTimeFormat();
  const time = formatTime(Date.parse(at), timeFormat);
  const name = fromTeam ? getTeamName(translateUi) : me.displayName || me.name || translateUi('you');
  return (
    <li className={cn('group/row flex gap-3 rounded-md px-4 py-0.5 transition-colors duration-100 hover:bg-message-hover', !continued && 'mt-message-group first:mt-0', pending && 'opacity-60')}>
      <div className="w-10 flex-none">
        {!continued && (fromTeam
          ? <TeamAvatar />
          : <Avatar id={me.userId ?? 'me'} name={name} avatar={me.avatar} avatarColor={me.avatarColor} size={40} className="mt-0.5" />)}
      </div>
      <div className="min-w-0 flex-1 select-text">
        {continued ? <span className="sr-only">{`${name}, ${time}: `}</span> : (
          <div className="flex items-baseline gap-2">
            <span className="truncate text-body font-medium text-text-primary">{name}</span>
            {fromTeam && <TeamTag />}
            <span className="flex-none select-none text-caption text-text-muted">{pending ? translateUi('sending') : <time dateTime={at}>{time}</time>}</span>
          </div>
        )}
        <div className="text-body leading-message text-text-message">{children}</div>
      </div>
    </li>
  );
}

/** Beside the team's name, the way the chat tags a webhook: what it says comes from Overcord. */
function TeamTag() {
  const { t: translateUi } = useTranslation('support');
  return (
    <span className="inline-flex h-[15px] flex-none select-none items-center self-center rounded-[4px] bg-accent-primary px-[5px] text-micro font-semibold uppercase leading-none tracking-[0.02em] text-primary-foreground">
      {translateUi('team')}
    </span>
  );
}

/** A state as a tinted pill with a dot, in the colour the state's text module gives it. */
export function StatePill({ label, tone }: { label: string; tone: string }) {
  return (
    <span className="inline-flex flex-none items-center gap-1.5 rounded-full bg-(--tone)/14 px-2 py-0.5 text-caption font-semibold text-text-primary" style={{ '--tone': tone } as CSSProperties}>
      <span aria-hidden className="size-1.5 rounded-full bg-(--tone)" />
      {label}
    </span>
  );
}
