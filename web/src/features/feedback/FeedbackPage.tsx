import { useEffect, useId, useState } from 'react';
import { CaretDownIcon, PlusIcon } from '@/shared/ui/icons';
import { PageHeader } from '@/shared/PageHeader';
import { Button } from '@/shared/ui/primitives/button';
import { Input } from '@/shared/ui/primitives/input';
import { Textarea } from '@/shared/ui/primitives/textarea';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/primitives/dialog';
import { Skeleton, SkeletonGroup } from '@/shared/ui/primitives/skeleton';
import { EmptyState } from '@/shared/ui/empty-state';
import { ErrorBanner } from '@/shared/ErrorBanner';
import { ApiError } from '@/shared/api/api';
import { announce } from '@/shared/lib/announce';
import { LOCALE } from '@/shared/lib/locale';
import { cn } from '@/shared/lib/utils';
import { CategoryPicker } from '@/features/support/CategoryPicker';
import { StatePill, TeamConversationMessage } from '@/features/support/TeamConversation';
import { FEEDBACK_CATEGORIES, FEEDBACK_STATUS, feedbackCategoryLabel } from './feedbackText';
import {
  FEEDBACK_BODY_MAX, FEEDBACK_BODY_MIN, FEEDBACK_TITLE_MAX, FEEDBACK_TITLE_MIN,
  markMyFeedbackSeen, sendFeedback, useMyFeedback, type FeedbackCategory, type OwnFeedback,
} from './myFeedback';

const SENT_AT = new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short', year: 'numeric' });

function describeError(err: unknown): string {
  if (err instanceof ApiError && err.status === 429) return 'Você enviou muitos feedbacks seguidos. Tente de novo mais tarde.';
  if (err instanceof ApiError && err.status === 400) return 'Confira o título e a descrição.';
  return 'Não foi possível enviar agora. Tente de novo.';
}

/** Send the team an idea, a problem or anything else, and follow what happened to each one: its status
 * and the team's answer. Opening the page reads the news, which takes the sidebar's dot away. */
export function FeedbackPage() {
  const feedback = useMyFeedback();
  const [writing, setWriting] = useState(false);
  // each opening of the dialog starts a fresh form
  const [round, setRound] = useState(0);
  const write = () => { setRound((n) => n + 1); setWriting(true); };
  // what was news when it arrived stays marked while the page is open, even after it is read
  const [news, setNews] = useState<ReadonlySet<string>>(() => new Set());
  const [newsKey, setNewsKey] = useState('');
  const unseenKey = feedback.value?.filter((item) => item.unseen).map((item) => item.id).join(',') ?? '';
  if (unseenKey && unseenKey !== newsKey) {
    setNewsKey(unseenKey);
    setNews((prev) => new Set([...prev, ...unseenKey.split(',')]));
  }

  // being on the page is reading it: the sidebar's dot goes, here and in other tabs
  useEffect(() => {
    if (unseenKey) void markMyFeedbackSeen();
  }, [unseenKey]);

  const count = feedback.value?.length ?? 0;
  const newButton = (
    <Button type="button" size="sm" onClick={write}>
      <PlusIcon size={16} aria-hidden />
      Novo feedback
    </Button>
  );

  return (
    <main className="flex h-full min-h-0 flex-col">
      <PageHeader title="Feedback" subtitle="Ideias, problemas e o que mais você quiser contar à equipe" actions={newButton} />
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-3xl flex-col px-4 py-4 md:px-8 md:py-6">
          {feedback.status === 'loading' ? (
            <SkeletonGroup label="Carregando seus feedbacks" className="flex flex-col gap-1 pt-10">
              {[0, 1, 2].map((i) => <Skeleton key={i} className="h-[62px] w-full rounded-lg" />)}
            </SkeletonGroup>
          ) : feedback.status === 'error' ? (
            <ErrorBanner>
              Não foi possível carregar seus feedbacks.{' '}
              <button type="button" onClick={feedback.retry} className="font-medium underline focus-ring">Tentar de novo</button>
            </ErrorBanner>
          ) : count > 0 ? (
            <section aria-labelledby="feedback-history" className="flex flex-col">
              <div className="mb-2 flex select-none items-baseline gap-1 text-label font-medium text-text-secondary">
                <h2 id="feedback-history">Seus feedbacks</h2>
                <span aria-hidden>—</span><span>{count}</span>
              </div>
              <ul aria-label="Seus feedbacks" className="flex flex-col">
                {feedback.value!.map((item) => <FeedbackItem key={item.id} item={item} isNew={news.has(item.id)} />)}
              </ul>
            </section>
          ) : (
            <EmptyState illustration="chat" title="Nada enviado ainda"
              description="Conte uma ideia, um problema ou o que achar. A equipe lê tudo, e você acompanha aqui o que aconteceu com cada um."
              action={<Button type="button" onClick={write}>Enviar um feedback</Button>} />
          )}
        </div>
      </div>
      <FeedbackDialog key={round} open={writing} onOpenChange={setWriting} />
    </main>
  );
}

/** Writing one; the page gives it a new key each time it opens, so it starts empty. */
function FeedbackDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [sending, setSending] = useState(false);
  return (
    <Dialog open={open} onOpenChange={(next) => { if (!sending) onOpenChange(next); }}>
      <DialogContent className="gap-0 p-0 text-text-primary sm:max-w-lg">
        <DialogHeader className="px-5 pt-5 pb-1">
          <DialogTitle className="text-title">Novo feedback</DialogTitle>
          <DialogDescription>A equipe lê tudo, e você acompanha aqui a situação e a resposta.</DialogDescription>
        </DialogHeader>
        <FeedbackForm onSending={setSending} onSent={() => onOpenChange(false)} onCancel={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

function FeedbackForm({ onSending, onSent, onCancel }: { onSending: (sending: boolean) => void; onSent: () => void; onCancel: () => void }) {
  const titleId = useId();
  const bodyId = useId();
  const [category, setCategory] = useState<FeedbackCategory>('idea');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const titleOk = title.trim().length >= FEEDBACK_TITLE_MIN;
  const bodyOk = body.trim().length >= FEEDBACK_BODY_MIN;
  const chosen = FEEDBACK_CATEGORIES.find((option) => option.value === category);

  async function submit() {
    if (!titleOk || !bodyOk || sending) return;
    setSending(true);
    onSending(true);
    setError(null);
    try {
      await sendFeedback({ category, title: title.trim(), body: body.trim() });
      announce('Feedback enviado. Acompanhe na lista.');
      onSending(false);
      onSent();
    } catch (err) {
      setError(describeError(err));
      setSending(false);
      onSending(false);
    }
  }

  return (
    <form className="flex flex-col" onSubmit={(event) => { event.preventDefault(); void submit(); }}>
      <div className="flex flex-col gap-5 px-5 py-4">
        <CategoryPicker options={FEEDBACK_CATEGORIES} value={category} onChange={setCategory} hint={chosen?.hint} disabled={sending} />
        <div className="flex flex-col gap-2">
          <label htmlFor={titleId} className="text-label font-medium text-text-secondary">Título</label>
          <Input id={titleId} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={FEEDBACK_TITLE_MAX} disabled={sending}
            placeholder={category === 'problem' ? 'Ex.: O áudio cai quando troco de aba' : 'Ex.: Poder fixar conversas no topo'} />
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor={bodyId} className="text-label font-medium text-text-secondary">Descrição</label>
          <Textarea id={bodyId} value={body} onChange={(e) => setBody(e.target.value)} maxLength={FEEDBACK_BODY_MAX} rows={5} disabled={sending}
            placeholder={category === 'problem' ? 'O que aconteceu, o que você esperava e como repetir.' : 'Conte com detalhes o que você gostaria.'}
            className="min-h-28 resize-y" />
          <span className="self-end text-caption tabular-nums text-text-muted">{body.length}/{FEEDBACK_BODY_MAX}</span>
        </div>
        {error && <p role="alert" className="text-label text-red-text">{error}</p>}
      </div>
      <DialogFooter className="border-t border-border px-5 py-4">
        <Button type="button" variant="secondary" onClick={onCancel} disabled={sending}>Cancelar</Button>
        <Button type="submit" disabled={!titleOk || !bodyOk || sending}>{sending ? 'Enviando…' : 'Enviar feedback'}</Button>
      </DialogFooter>
    </form>
  );
}

const StatusPill = ({ status }: { status: OwnFeedback['status'] }) => <StatePill label={FEEDBACK_STATUS[status].label} tone={FEEDBACK_STATUS[status].tone} />;

/** A feedback as a row of a list in the app; open, it is the start of a conversation with the team:
 * what was sent and, when there is one, the team's answer. */
function FeedbackItem({ item, isNew }: { item: OwnFeedback; isNew: boolean }) {
  const [open, setOpen] = useState(isNew);
  const detailsId = useId();
  const Icon = FEEDBACK_CATEGORIES.find((option) => option.value === item.category)?.icon ?? FEEDBACK_CATEGORIES[0]!.icon;
  return (
    <li className="border-t border-border-subtle first:border-t-0">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-controls={detailsId}
        className="-mx-2.5 my-px flex min-h-[62px] w-[calc(100%+1.25rem)] items-center gap-3 rounded-lg px-2.5 text-left transition-colors focus-ring hover:bg-nav-hover">
        <span className="relative flex-none">
          <span aria-hidden className="grid size-10 place-items-center rounded-full bg-bg-secondary text-text-secondary"><Icon size={20} /></span>
          {isNew && <span aria-hidden className="absolute -right-0.5 -top-0.5 size-3 rounded-full border-2 border-surface-panel bg-accent-primary" />}
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className={cn('truncate text-body', isNew ? 'font-semibold text-text-strong' : 'font-medium text-text-primary')}>{item.title}</span>
          <span className="truncate text-label text-text-secondary">
            {feedbackCategoryLabel(item.category)} · <time dateTime={item.createdAt}>{SENT_AT.format(new Date(item.createdAt))}</time>
            {item.response && <> · <span className="text-accent-text">Respondido</span></>}
          </span>
        </span>
        {isNew && <span className="flex-none rounded-full bg-accent-primary px-2 py-0.5 text-micro font-bold uppercase text-white max-sm:sr-only">Novidade</span>}
        <StatusPill status={item.status} />
        <CaretDownIcon size={16} aria-hidden className={cn('flex-none text-text-muted transition-transform duration-150 motion-reduce:transition-none', open && 'rotate-180')} />
      </button>
      {open && (
        <div id={detailsId} className="mb-3 flex flex-col gap-3 rounded-xl border border-border-subtle bg-surface-app/40 py-3">
          <ol aria-label="Conversa" className="flex flex-col">
            <TeamConversationMessage fromTeam={false} at={item.createdAt}>
              <p className="font-semibold text-text-primary wrap-break-word">{item.title}</p>
              <p className="whitespace-pre-wrap wrap-break-word">{item.body}</p>
            </TeamConversationMessage>
            {item.response && (
              <TeamConversationMessage fromTeam at={item.respondedAt ?? item.createdAt}>
                <p className="whitespace-pre-wrap wrap-break-word">{item.response}</p>
              </TeamConversationMessage>
            )}
          </ol>
          <p className="px-4 text-caption text-text-muted">{FEEDBACK_STATUS[item.status].description}</p>
        </div>
      )}
    </li>
  );
}
