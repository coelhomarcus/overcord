import { useTranslation } from 'react-i18next';
import { i18n as uiI18n } from '@/shared/i18n';
import { useEffect, useId, useState, type KeyboardEvent } from 'react';
import { ArrowLeftIcon, ArrowUpIcon, CaretRightIcon } from '@/shared/ui/icons';
import { Button } from '@/shared/ui/primitives/button';
import { Input } from '@/shared/ui/primitives/input';
import { Textarea } from '@/shared/ui/primitives/textarea';
import { Skeleton, SkeletonGroup } from '@/shared/ui/primitives/skeleton';
import { EmptyState } from '@/shared/ui/empty-state';
import { ErrorBanner } from '@/shared/ErrorBanner';
import { SettingsSection, SettingsSections } from '@/shared/ui/settings-layout';
import { ApiError } from '@/shared/api/api';
import { announce } from '@/shared/lib/announce';
import { formatTime } from '@/shared/lib/formatChatTime';
import { currentLocale } from '@/shared/lib/locale';
import { useTimeFormat } from '@/shared/lib/timeFormat';
import { cn } from '@/shared/lib/utils';
import { getSupportCategories, getSupportStatus, supportCategoryLabel } from './supportText';
import { StatePill, TeamConversationMessage } from './TeamConversation';
import { continuesRun } from './conversationRuns';
import { CategoryPicker } from './CategoryPicker';
import {
  SUPPORT_FIRST_MESSAGE_MIN, SUPPORT_MESSAGE_MAX, SUPPORT_SUBJECT_MAX, SUPPORT_SUBJECT_MIN,
  markTicketSeen, openTicket, replyToTicket, useMyTickets, useTicket, type OwnTicket, type SupportCategory, type SupportStatus,
} from './mySupport';


type View = { kind: 'list' } | { kind: 'new' } | { kind: 'ticket'; id: string };

function describeError(err: unknown, action: 'open' | 'reply'): string {
  if (err instanceof ApiError && err.status === 429) {
    return action === 'open' ? uiI18n.t('support:youOpenedALotOfTicketsInARowTryAgain') : uiI18n.t('support:youSentALotOfFollowUpMessagesTryAgainLater');
  }
  if (err instanceof ApiError && err.status === 404) return uiI18n.t('support:thatTicketDoesnTExistAnymore');
  if (err instanceof ApiError && err.status === 400) return action === 'open' ? uiI18n.t('support:checkOutTheSubjectAndTheMessage') : uiI18n.t('support:checkTheMessage');
  return uiI18n.t('support:couldNotSendNowTryAgain');
}

/** Support, the last settings category: ask the team for help, follow each ticket's status and talk it
 * through, one conversation per ticket. Opening a ticket with news reads it, which takes the top bar's dot away. */
export function SupportSettings() {
  const [view, setView] = useState<View>({ kind: 'list' });
  if (view.kind === 'new') return <NewTicket onBack={() => setView({ kind: 'list' })} onOpened={(id) => setView({ kind: 'ticket', id })} />;
  if (view.kind === 'ticket') return <TicketConversationView key={view.id} id={view.id} onBack={() => setView({ kind: 'list' })} />;
  return <TicketList onNew={() => setView({ kind: 'new' })} onOpen={(id) => setView({ kind: 'ticket', id })} />;
}

function BackButton({ onClick }: { onClick: () => void }) {
  const { t: translateUi } = useTranslation('support');
  return (
    <button type="button" onClick={onClick} className="mb-6 inline-flex items-center gap-1.5 self-start rounded-sm text-label font-medium text-text-secondary focus-ring hover:text-text-primary">
      <ArrowLeftIcon size={16} aria-hidden />
      {translateUi('backToTickets')}
    </button>
  );
}

const StatusPill = ({ status }: { status: SupportStatus }) => <StatePill label={getSupportStatus()[status].label} tone={getSupportStatus()[status].tone} />;

function TicketList({ onNew, onOpen }: { onNew: () => void; onOpen: (id: string) => void }) {
  const { t: translateUi } = useTranslation('support');
  const tickets = useMyTickets();
  const count = tickets.value?.length ?? 0;
  return (
    <SettingsSections>
      <SettingsSection
        id="support-tickets"
        title={translateUi('support')}
        description={translateUi('doYouNeedHelpOrDoYouHaveAQuestionOpen')}
      >
        <div className="flex flex-col">
          <div className="mb-2 flex items-center justify-between gap-3">
            <p className="flex select-none items-baseline gap-1 text-label font-medium text-text-secondary">
              {translateUi('yourTickets')}{count > 0 && <><span aria-hidden>—</span><span>{count}</span></>}
            </p>
            <Button type="button" onClick={onNew}>{translateUi('newTicket')}</Button>
          </div>
          {tickets.status === 'loading' ? (
            <SkeletonGroup label={translateUi('loadingYourTickets')} className="flex flex-col gap-1">
              {[0, 1, 2].map((i) => <Skeleton key={i} className="h-[62px] w-full rounded-lg" />)}
            </SkeletonGroup>
          ) : tickets.status === 'error' ? (
            <ErrorBanner>
              {translateUi('couldNotLoadYourTickets')}{' '}
              <button type="button" onClick={tickets.retry} className="font-medium underline focus-ring">{translateUi('tryAgain')}</button>
            </ErrorBanner>
          ) : tickets.value && tickets.value.length > 0 ? (
            <ul aria-label={translateUi('yourTickets')} className="flex flex-col">
              {tickets.value.map((ticket) => <TicketRow key={ticket.id} ticket={ticket} onOpen={() => onOpen(ticket.id)} />)}
            </ul>
          ) : (
            <EmptyState illustration="chat" title={translateUi('noTicketsYet')} description={translateUi('whenYouOpenOneItShowsUpHereWithTheSituation')} />
          )}
        </div>
      </SettingsSection>
    </SettingsSections>
  );
}

/** A ticket as a row of a list in the app (the friends list, the DMs): its kind's icon, the subject
 * and when it last moved, a hairline above the next. Unread news shows like an unread conversation. */
function TicketRow({ ticket, onOpen }: { ticket: OwnTicket; onOpen: () => void }) {
  const { t: translateUi } = useTranslation('support');
  const timeFormat = useTimeFormat();
  const Icon = getSupportCategories(translateUi).find((option) => option.value === ticket.category)?.icon ?? getSupportCategories(translateUi)[0]!.icon;
  return (
    <li className="border-t border-border-subtle first:border-t-0">
      <button type="button" onClick={onOpen}
        className="group/row -mx-2.5 my-px flex min-h-[62px] w-[calc(100%+1.25rem)] items-center gap-3 rounded-lg px-2.5 text-left transition-colors focus-ring hover:bg-nav-hover">
        <span className="relative flex-none">
          <span aria-hidden className="grid size-10 place-items-center rounded-full bg-bg-secondary text-text-secondary"><Icon size={20} /></span>
          {ticket.unseen && <span aria-hidden className="absolute -right-0.5 -top-0.5 size-3 rounded-full border-2 border-surface-panel bg-accent-primary" />}
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className={cn('truncate text-body', ticket.unseen ? 'font-semibold text-text-strong' : 'font-medium text-text-primary')}>{ticket.subject}</span>
          <span className="truncate text-label text-text-secondary">
            {supportCategoryLabel(ticket.category)} · <time dateTime={ticket.lastMessageAt}>{formatTime(Date.parse(ticket.lastMessageAt), timeFormat)}</time>
          </span>
        </span>
        {ticket.unseen && <span className="flex-none rounded-full bg-accent-primary px-2 py-0.5 text-micro font-bold uppercase text-white max-sm:sr-only">{translateUi('newResponse')}</span>}
        <StatusPill status={ticket.status} />
        <CaretRightIcon size={16} aria-hidden className="flex-none text-text-muted" />
      </button>
    </li>
  );
}

function NewTicket({ onBack, onOpened }: { onBack: () => void; onOpened: (id: string) => void }) {
  const { t: translateUi } = useTranslation('support');
  const subjectId = useId();
  const bodyId = useId();
  const [category, setCategory] = useState<SupportCategory>('question');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const subjectOk = subject.trim().length >= SUPPORT_SUBJECT_MIN;
  const bodyOk = body.trim().length >= SUPPORT_FIRST_MESSAGE_MIN;
  const chosen = getSupportCategories(translateUi).find((option) => option.value === category);

  async function submit() {
    if (!subjectOk || !bodyOk || sending) return;
    setSending(true);
    setError(null);
    try {
      const ticket = await openTicket({ category, subject: subject.trim(), body: body.trim() });
      announce(translateUi('ticketOpen'));
      onOpened(ticket.id);
    } catch (err) {
      setError(describeError(err, 'open'));
      setSending(false);
    }
  }

  return (
    <div className="flex flex-col">
      <BackButton onClick={onBack} />
      <SettingsSection title={translateUi('newTicket')} description={translateUi('tellUsWhatHappenedToTheFullestDetailAndTheTeam')}>
        <form className="flex flex-col gap-6" onSubmit={(event) => { event.preventDefault(); void submit(); }}>
          <CategoryPicker options={getSupportCategories(translateUi)} value={category} onChange={setCategory} hint={chosen?.hint} />
          <div className="flex flex-col gap-2">
            <label htmlFor={subjectId} className="text-label font-medium text-text-secondary">{translateUi('subject')}</label>
            <Input id={subjectId} value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={SUPPORT_SUBJECT_MAX} disabled={sending}
              placeholder={translateUi('exIDoNotReceiveTheVerificationCode')} />
          </div>
          <div className="flex flex-col gap-2">
            <label htmlFor={bodyId} className="text-label font-medium text-text-secondary">{translateUi('message')}</label>
            <Textarea id={bodyId} value={body} onChange={(e) => setBody(e.target.value)} maxLength={SUPPORT_MESSAGE_MAX} rows={6} disabled={sending}
              placeholder={translateUi('whatYouTriedToDoWhatHappenedAndIfItS')} className="min-h-32 resize-y" />
            <span className="self-end text-caption tabular-nums text-text-muted">{body.length}/{SUPPORT_MESSAGE_MAX}</span>
          </div>
          {error && <p role="alert" className="text-label text-red-text">{error}</p>}
          <div className="flex flex-wrap items-center justify-end gap-3">
            <Button type="button" variant="secondary" onClick={onBack} disabled={sending}>{translateUi('cancel')}</Button>
            <Button type="submit" disabled={!subjectOk || !bodyOk || sending}>{sending ? translateUi('sending') : translateUi('openTicket')}</Button>
          </div>
        </form>
      </SettingsSection>
    </div>
  );
}

function TicketConversationView({ id, onBack }: { id: string; onBack: () => void }) {
  const { t: translateUi } = useTranslation('support');
  const conversation = useTicket(id);
  const unseen = conversation.value?.ticket.unseen ?? false;

  // reading the conversation is reading its news: the top bar's dot goes, here and in other tabs
  useEffect(() => {
    if (unseen) void markTicketSeen(id);
  }, [id, unseen]);

  if (!conversation.value) {
    return (
      <div className="flex flex-col">
        <BackButton onClick={onBack} />
        {conversation.status === 'error' ? (
          <ErrorBanner>
            {translateUi('couldNotLoadTicket')}{' '}
            <button type="button" onClick={conversation.retry} className="font-medium underline focus-ring">{translateUi('tryAgain')}</button>
          </ErrorBanner>
        ) : (
          <SkeletonGroup label={translateUi('loadingTicket')} className="flex flex-col gap-3">
            <Skeleton className="h-8 w-2/3 rounded-md" />
            {[0, 1].map((i) => <Skeleton key={i} className="h-16 w-full rounded-lg" />)}
          </SkeletonGroup>
        )}
      </div>
    );
  }

  const { ticket, messages } = conversation.value;
  return (
    <div className="flex flex-col">
      <BackButton onClick={onBack} />
      <header className="flex flex-col gap-2.5">
        <h3 className="text-display font-semibold text-text-strong wrap-break-word">{ticket.subject}</h3>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-label text-text-muted">
          <StatusPill status={ticket.status} />
          <span>{supportCategoryLabel(ticket.category)}</span>
          <span aria-hidden>·</span>
          <span>{translateUi('opened')} <time dateTime={ticket.createdAt}>{new Date(ticket.createdAt).toLocaleDateString(currentLocale(), { day: 'numeric', month: 'short', year: 'numeric' })}</time></span>
        </div>
        <p className="text-label text-text-secondary">{getSupportStatus(translateUi)[ticket.status].description}</p>
      </header>
      <div className="mt-6 flex flex-col overflow-hidden rounded-xl border border-border-subtle bg-surface-app/40">
        <ol aria-label={translateUi('messages')} className="flex flex-col py-4">
          {messages.map((message, index) => (
            <TeamConversationMessage key={message.id} fromTeam={message.fromTeam} at={message.createdAt} pending={message.pending}
              continued={continuesRun(messages[index - 1], message)}>
              <p className="whitespace-pre-wrap wrap-break-word">{message.body}</p>
            </TeamConversationMessage>
          ))}
        </ol>
        <ReplyForm id={id} resolved={ticket.status === 'resolved'} />
      </div>
    </div>
  );
}

/** The chat's composer, for the ticket: Enter sends, Shift+Enter breaks the line. */
function ReplyForm({ id, resolved }: { id: string; resolved: boolean }) {
  const { t: translateUi } = useTranslation('support');
  const fieldId = useId();
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ok = body.trim().length > 0;

  async function submit() {
    if (!ok || sending) return;
    const text = body.trim();
    setSending(true);
    setError(null);
    // the message shows in the conversation at once; the field gets it back if it fails
    setBody('');
    try {
      await replyToTicket(id, text);
      announce(translateUi('replySent'));
    } catch (err) {
      setBody(text);
      setError(describeError(err, 'reply'));
    } finally {
      setSending(false);
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    void submit();
  }

  return (
    <form className="flex flex-col gap-2 px-3 pb-3" onSubmit={(event) => { event.preventDefault(); void submit(); }}>
      <label htmlFor={fieldId} className="sr-only">{resolved ? translateUi('answerAndReopen') : translateUi('reply')}</label>
      <div className="flex items-end gap-1 rounded-lg border border-border-default bg-bg-card py-1.5 pr-1.5 pl-3 focus-within:border-border-strong">
        <textarea id={fieldId} value={body} onChange={(e) => setBody(e.target.value)} onKeyDown={onKeyDown} maxLength={SUPPORT_MESSAGE_MAX} rows={1} disabled={sending}
          placeholder={resolved ? translateUi('replyReopenTheTicket') : translateUi('replyToTheTeam')}
          className="field-sizing-content max-h-60 min-h-[34px] flex-1 resize-none bg-transparent py-1.5 text-body leading-message text-text-primary outline-none placeholder:text-text-muted disabled:opacity-50" />
        <Button type="submit" size="icon" variant={ok ? 'default' : 'secondary'} aria-label={translateUi('sendReply')} disabled={!ok || sending}>
          <ArrowUpIcon size={20} aria-hidden />
        </Button>
      </div>
      {error && <p role="alert" className="px-1 text-label text-red-text">{error}</p>}
    </form>
  );
}
