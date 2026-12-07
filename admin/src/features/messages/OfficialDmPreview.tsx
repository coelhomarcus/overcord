import { useTranslation } from 'react-i18next';
import { Avatar } from '@/shared/Avatar';
import { currentLocale } from '@/shared/lib/locale';
import { cn } from '@/shared/lib/utils';
import { SealCheckIcon } from '@/shared/ui/icons';
import { MessageText } from './MessageText';

// The official account's DM as a person sees it in the app, drawn with the app's own classes and
// palette (.app-preview): the conversation header (web/src/features/conversations/ConversationPanel.tsx),
// the message (web/src/features/chat/MessageRow.tsx), the OFICIAL tag (web/src/features/official/OfficialTag.tsx)
// and the note that replaces the composer (web/src/features/friends/DirectComposerGate.tsx).
// Keep it in step with those files.

interface OfficialIdentity {
  id: string;
  displayName: string;
  avatar: string;
  avatarColor: string;
}

/** The tag beside the official account's name. */
export function OfficialTag({ size = 'sm' }: { size?: 'sm' | 'md' }) {
  const { t: translateMessagesText } = useTranslation('messages');
  return (
    <span className={cn(
      'inline-flex flex-none select-none items-center gap-0.5 self-center rounded-[4px] bg-accent-primary font-semibold uppercase leading-none tracking-[0.02em] text-white',
      size === 'sm' ? 'h-[15px] pl-[3px] pr-[5px] text-micro' : 'h-[18px] pl-1 pr-1.5 text-caption',
    )}>
      <SealCheckIcon size={size === 'sm' ? 11 : 13} weight="fill" aria-hidden />
      {translateMessagesText('official')}
    </span>
  );
}

/** A message from the official account, as one row of the chat. */
export function OfficialMessage({ account, text, at }: { account: OfficialIdentity; text: string; at: Date }) {
  return (
    <div className="flex gap-3 rounded-md px-4 py-0.5 transition-colors duration-100 hover:bg-message-hover">
      <div className="w-10 flex-none">
        <Avatar id={account.id} name={account.displayName} avatar={account.avatar} avatarColor={account.avatarColor} size={40} className="mt-0.5" />
      </div>
      <div className="min-w-0 flex-1 select-text">
        <div className="flex items-baseline gap-2">
          <span className="truncate text-body font-medium text-text-primary">{account.displayName}</span>
          <OfficialTag />
          <span className="flex-none select-none text-caption text-text-muted">{at.toLocaleTimeString(currentLocale(), { hour: '2-digit', minute: '2-digit' })}</span>
        </div>
        <div className="text-body leading-[1.375] text-text-message">
          <MessageText text={text} />
        </div>
      </div>
    </div>
  );
}

/** The whole DM: header, the message (or where it will go) and the note under it. */
export function OfficialDmPreview({ account, text, at }: { account: OfficialIdentity; text: string; at: Date }) {
  const { t: translateUi } = useTranslation('messages');
  return (
    <div className="app-preview flex min-w-0 flex-col overflow-hidden rounded-xl border border-border-default bg-surface-panel font-sans">
      <div className="flex h-12 flex-none items-center gap-2 border-b border-border-subtle px-4">
        <Avatar id={account.id} name={account.displayName} avatar={account.avatar} avatarColor={account.avatarColor} size={24} />
        <span className="min-w-0 truncate text-body font-semibold text-text-strong">{account.displayName}</span>
        <OfficialTag />
      </div>
      <div className="flex min-h-44 flex-1 flex-col justify-end pt-6 pb-4">
        {text.trim() ? (
          <div className="mt-[17px]"><OfficialMessage account={account} text={text} at={at} /></div>
        ) : (
          <p className="px-4 text-center text-label text-text-faint">{translateUi('startWritingToSeeTheMessageHere')}</p>
        )}
      </div>
      <div className="mx-4 mb-4 flex items-center gap-3 rounded-lg border border-border-default bg-bg-secondary px-4 py-3">
        <SealCheckIcon size={20} weight="fill" aria-hidden className="flex-none text-accent-text" />
        <p className="text-label text-text-muted">{translateUi('thisIsOvercordSOfficialAccountAndSheJustSendsNotices')}</p>
      </div>
    </div>
  );
}
