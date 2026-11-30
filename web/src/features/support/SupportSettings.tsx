import { useEffect, useId, useState, type CSSProperties } from 'react';
import { ArrowLeftIcon, CaretRightIcon, SupportIcon } from '@/shared/ui/icons';
import { Button } from '@/shared/ui/primitives/button';
import { Input } from '@/shared/ui/primitives/input';
import { Textarea } from '@/shared/ui/primitives/textarea';
import { Skeleton, SkeletonGroup } from '@/shared/ui/primitives/skeleton';
import { EmptyState } from '@/shared/ui/empty-state';
import { ErrorBanner } from '@/shared/ErrorBanner';
import { SettingsSection, SettingsSections } from '@/shared/ui/settings-layout';
import { ApiError } from '@/shared/api/api';
import { announce } from '@/shared/lib/announce';
import { LOCALE } from '@/shared/lib/locale';
import { plural } from '@/shared/lib/plural';
import { timeOptions, useTimeFormat } from '@/shared/lib/timeFormat';
import { cn } from '@/shared/lib/utils';
import { SUPPORT_CATEGORIES, SUPPORT_STATUS, TEAM_NAME, supportCategoryLabel } from './supportText';
import {
  SUPPORT_FIRST_MESSAGE_MIN, SUPPORT_MESSAGE_MAX, SUPPORT_SUBJECT_MAX, SUPPORT_SUBJECT_MIN,
  markTicketSeen, openTicket, replyToTicket, useMyTickets, useTicket, type OwnTicket, type SupportCategory, type SupportStatus,
} from './mySupport';

const DAY = new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short', year: 'numeric' });

type View = { kind: 'list' } | { kind: 'new' } | { kind: 'ticket'; id: string };

function describeError(err: unknown, action: 'open' | 'reply'): string {
  if (err instanceof ApiError && err.status === 429) {
    return action === 'open' ? 'Você abriu muitos tickets seguidos. Tente de novo mais tarde.' : 'Você mandou muitas mensagens seguidas. Tente de novo mais tarde.';
  }
  if (err instanceof ApiError && err.status === 404) return 'Esse ticket não existe mais.';
  if (err instanceof ApiError && err.status === 400) return action === 'open' ? 'Confira o assunto e a mensagem.' : 'Confira a mensagem.';
  return 'Não foi possível enviar agora. Tente de novo.';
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
  return (
    <button type="button" onClick={onClick} className="mb-6 inline-flex items-center gap-1.5 self-start rounded-sm text-label font-medium text-text-secondary focus-ring hover:text-text-primary">
      <ArrowLeftIcon size={16} aria-hidden />
      Voltar aos tickets
    </button>
  );
}

function StatusPill({ status }: { status: SupportStatus }) {
  const { label, tone } = SUPPORT_STATUS[status];
  return (
    <span className="inline-flex flex-none items-center gap-1.5 rounded-full border border-(--tone)/40 bg-(--tone)/12 px-2 py-0.5 text-caption font-semibold text-text-primary" style={{ '--tone': tone } as CSSProperties}>
      <span aria-hidden className="size-1.5 rounded-full bg-(--tone)" />
      {label}
    </span>
  );
}

function TicketList({ onNew, onOpen }: { onNew: () => void; onOpen: (id: string) => void }) {
  const tickets = useMyTickets();
  const count = tickets.value?.length ?? 0;
  return (
    <SettingsSections>
      <SettingsSection
        id="support-tickets"
        title="Suporte"
        description="Precisa de ajuda ou tem uma dúvida? Abra um ticket e a equipe do Overcord responde por aqui. Você recebe um aviso quando chegar resposta."
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-label text-text-muted">{count > 0 ? `${count} ${plural(count, 'ticket', 'tickets')}` : 'Seus tickets'}</p>
          <Button type="button" onClick={onNew}>Novo ticket</Button>
        </div>
        {tickets.status === 'loading' ? (
          <SkeletonGroup label="Carregando seus tickets" className="flex flex-col gap-2">
            {[0, 1, 2].map((i) => <Skeleton key={i} className="h-16 w-full rounded-xl" />)}
          </SkeletonGroup>
        ) : tickets.status === 'error' ? (
          <ErrorBanner>
            Não foi possível carregar seus tickets.{' '}
            <button type="button" onClick={tickets.retry} className="font-medium underline focus-ring">Tentar de novo</button>
          </ErrorBanner>
        ) : tickets.value && tickets.value.length > 0 ? (
          <ul aria-label="Seus tickets" className="flex flex-col gap-2">
            {tickets.value.map((ticket) => <TicketRow key={ticket.id} ticket={ticket} onOpen={() => onOpen(ticket.id)} />)}
          </ul>
        ) : (
          <EmptyState size="compact" illustration="chat" title="Nenhum ticket ainda" description="Quando você abrir um, ele aparece aqui com a situação e as respostas da equipe." />
        )}
      </SettingsSection>
    </SettingsSections>
  );
}

function TicketRow({ ticket, onOpen }: { ticket: OwnTicket; onOpen: () => void }) {
  return (
    <li>
      <button type="button" onClick={onOpen}
        className={cn('flex w-full items-center gap-3 rounded-xl border bg-bg-card px-4 py-3 text-left transition-colors focus-ring hover:bg-fill-hover', ticket.unseen ? 'border-accent-primary/60' : 'border-border-default')}>
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="flex min-w-0 items-center gap-2">
            {ticket.unseen && <span className="flex-none rounded-full bg-accent-primary px-1.5 py-px text-micro font-bold uppercase text-white">Nova resposta</span>}
            <span className="truncate text-body font-semibold text-text-strong">{ticket.subject}</span>
          </span>
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-caption text-text-muted">
            <span>{supportCategoryLabel(ticket.category)}</span>
            <span aria-hidden>·</span>
            <span>Aberto em <time dateTime={ticket.createdAt}>{DAY.format(new Date(ticket.createdAt))}</time></span>
          </span>
        </span>
        <StatusPill status={ticket.status} />
        <CaretRightIcon size={16} aria-hidden className="flex-none text-text-muted" />
      </button>
    </li>
  );
}

function NewTicket({ onBack, onOpened }: { onBack: () => void; onOpened: (id: string) => void }) {
  const subjectId = useId();
  const bodyId = useId();
  const [category, setCategory] = useState<SupportCategory>('question');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const subjectOk = subject.trim().length >= SUPPORT_SUBJECT_MIN;
  const bodyOk = body.trim().length >= SUPPORT_FIRST_MESSAGE_MIN;

  async function submit() {
    if (!subjectOk || !bodyOk || sending) return;
    setSending(true);
    setError(null);
    try {
      const ticket = await openTicket({ category, subject: subject.trim(), body: body.trim() });
      announce('Ticket aberto');
      onOpened(ticket.id);
    } catch (err) {
      setError(describeError(err, 'open'));
      setSending(false);
    }
  }

  return (
    <div className="flex flex-col">
      <BackButton onClick={onBack} />
      <SettingsSection title="Novo ticket" description="Conte o que aconteceu com o máximo de detalhes. A equipe responde aqui, nesta conversa.">
        <form className="flex flex-col gap-5" onSubmit={(event) => { event.preventDefault(); void submit(); }}>
          <div role="radiogroup" aria-label="Tipo" className="grid grid-cols-2 gap-2 @[560px]:grid-cols-4">
            {SUPPORT_CATEGORIES.map((option) => {
              const Icon = option.icon;
              const checked = category === option.value;
              return (
                <button key={option.value} type="button" role="radio" aria-checked={checked} onClick={() => setCategory(option.value)}
                  className={cn(
                    'flex min-w-0 flex-col items-center gap-1 rounded-xl border px-2 py-3 text-center transition-colors focus-ring',
                    checked ? 'border-accent-primary bg-accent-primary/12 text-text-primary' : 'border-border-default text-text-secondary hover:bg-fill-hover hover:text-text-primary',
                  )}>
                  <Icon size={22} weight={checked ? 'fill' : 'regular'} aria-hidden />
                  <span className="text-label font-semibold">{option.label}</span>
                  <span className="text-caption text-text-muted">{option.hint}</span>
                </button>
              );
            })}
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={subjectId} className="text-label font-medium text-text-secondary">Assunto</label>
            <Input id={subjectId} value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={SUPPORT_SUBJECT_MAX} disabled={sending}
              placeholder="Ex.: Não recebo o código de verificação" />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={bodyId} className="text-label font-medium text-text-secondary">Mensagem</label>
            <Textarea id={bodyId} value={body} onChange={(e) => setBody(e.target.value)} maxLength={SUPPORT_MESSAGE_MAX} rows={6} disabled={sending}
              placeholder="O que você tentou fazer, o que aconteceu e, se for um problema, como repetir." className="min-h-32 resize-y" />
            <span className="self-end text-caption tabular-nums text-text-muted">{body.length}/{SUPPORT_MESSAGE_MAX}</span>
          </div>
          {error && <p role="alert" className="text-label text-red-text">{error}</p>}
          <div className="flex flex-wrap items-center justify-end gap-3">
            <Button type="button" variant="secondary" onClick={onBack} disabled={sending}>Cancelar</Button>
            <Button type="submit" disabled={!subjectOk || !bodyOk || sending}>{sending ? 'Enviando…' : 'Abrir ticket'}</Button>
          </div>
        </form>
      </SettingsSection>
    </div>
  );
}

function TicketConversationView({ id, onBack }: { id: string; onBack: () => void }) {
  const conversation = useTicket(id);
  const timeFormat = useTimeFormat();
  const sentAt = new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short', ...timeOptions(timeFormat) });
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
            Não foi possível carregar o ticket.{' '}
            <button type="button" onClick={conversation.retry} className="font-medium underline focus-ring">Tentar de novo</button>
          </ErrorBanner>
        ) : (
          <SkeletonGroup label="Carregando o ticket" className="flex flex-col gap-3">
            <Skeleton className="h-8 w-2/3 rounded-md" />
            {[0, 1].map((i) => <Skeleton key={i} className="h-24 w-full rounded-xl" />)}
          </SkeletonGroup>
        )}
      </div>
    );
  }

  const { ticket, messages } = conversation.value;
  return (
    <div className="flex flex-col">
      <BackButton onClick={onBack} />
      <SettingsSection title={ticket.subject} description={`${supportCategoryLabel(ticket.category)} · Aberto em ${DAY.format(new Date(ticket.createdAt))}`}>
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border-default bg-bg-card px-4 py-3">
          <StatusPill status={ticket.status} />
          <p className="text-label text-text-secondary">{SUPPORT_STATUS[ticket.status].description}</p>
        </div>
        <ol aria-label="Mensagens" className="flex flex-col gap-3">
          {messages.map((message) => (
            <li key={message.id} className={cn('flex flex-col gap-1 rounded-xl px-4 py-3', message.fromTeam ? 'border-l-4 border-accent-primary bg-fill-subtle' : 'border border-border-default bg-bg-card', message.pending && 'opacity-60')}>
              <p className="flex flex-wrap items-center gap-x-2 text-caption">
                {message.fromTeam ? (
                  <span className="inline-flex items-center gap-1 font-semibold text-accent-text"><SupportIcon size={14} weight="fill" aria-hidden />{TEAM_NAME}</span>
                ) : (
                  <span className="font-semibold text-text-primary">Você</span>
                )}
                <span className="text-text-muted">{message.pending ? 'Enviando…' : <time dateTime={message.createdAt}>{sentAt.format(new Date(message.createdAt))}</time>}</span>
              </p>
              <p className="whitespace-pre-wrap break-words text-label text-text-primary">{message.body}</p>
            </li>
          ))}
        </ol>
        <ReplyForm id={id} resolved={ticket.status === 'resolved'} />
      </SettingsSection>
    </div>
  );
}

function ReplyForm({ id, resolved }: { id: string; resolved: boolean }) {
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
      announce('Resposta enviada');
    } catch (err) {
      setBody(text);
      setError(describeError(err, 'reply'));
    } finally {
      setSending(false);
    }
  }

  return (
    <form className="flex flex-col gap-2" onSubmit={(event) => { event.preventDefault(); void submit(); }}>
      <label htmlFor={fieldId} className="text-label font-medium text-text-secondary">{resolved ? 'Responder e reabrir' : 'Responder'}</label>
      <Textarea id={fieldId} value={body} onChange={(e) => setBody(e.target.value)} maxLength={SUPPORT_MESSAGE_MAX} rows={4} disabled={sending}
        placeholder="Escreva sua resposta para a equipe" className="min-h-24 resize-y" />
      {error && <p role="alert" className="text-label text-red-text">{error}</p>}
      <div className="flex justify-end">
        <Button type="submit" disabled={!ok || sending}>{sending ? 'Enviando…' : 'Enviar resposta'}</Button>
      </div>
    </form>
  );
}
