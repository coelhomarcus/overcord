import { useEffect, useId, useState, type CSSProperties } from 'react';
import { CaretDownIcon, PersonFeedbackIcon } from '@/shared/ui/icons';
import { PageHeader } from '@/shared/PageHeader';
import { Button } from '@/shared/ui/primitives/button';
import { Input } from '@/shared/ui/primitives/input';
import { Textarea } from '@/shared/ui/primitives/textarea';
import { Skeleton, SkeletonGroup } from '@/shared/ui/primitives/skeleton';
import { EmptyState } from '@/shared/ui/empty-state';
import { ErrorBanner } from '@/shared/ErrorBanner';
import { ApiError } from '@/shared/api/api';
import { announce } from '@/shared/lib/announce';
import { LOCALE } from '@/shared/lib/locale';
import { plural } from '@/shared/lib/plural';
import { cn } from '@/shared/lib/utils';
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

  return (
    <main className="flex h-full min-h-0 flex-col">
      <PageHeader title="Feedback" />
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 py-6 md:px-8 md:py-8">
          <section aria-labelledby="feedback-intro" className="flex items-start gap-4">
            <span aria-hidden className="flex size-12 flex-none items-center justify-center rounded-2xl bg-accent-primary/15 text-accent-text"><PersonFeedbackIcon size={26} /></span>
            <div className="flex min-w-0 flex-col gap-1">
              <h2 id="feedback-intro" className="text-title font-semibold text-text-strong">Ajude a melhorar o Overcord</h2>
              <p className="max-w-prose text-body text-text-secondary">Conte uma ideia, um problema ou o que achar. A equipe lê tudo, e você acompanha aqui o que aconteceu com cada um.</p>
            </div>
          </section>

          <FeedbackForm />

          <section aria-labelledby="feedback-history" className="flex flex-col gap-3">
            <div className="flex items-baseline justify-between gap-3">
              <h2 id="feedback-history" className="text-title font-semibold text-text-strong">Seus feedbacks</h2>
              {feedback.value && feedback.value.length > 0 && (
                <span className="text-label text-text-muted">{`${feedback.value.length} ${plural(feedback.value.length, 'enviado', 'enviados')}`}</span>
              )}
            </div>
            {feedback.status === 'loading' ? (
              <SkeletonGroup label="Carregando seus feedbacks" className="flex flex-col gap-2">
                {[0, 1, 2].map((i) => <Skeleton key={i} className="h-[4.5rem] w-full rounded-xl" />)}
              </SkeletonGroup>
            ) : feedback.status === 'error' ? (
              <ErrorBanner>
                Não foi possível carregar seus feedbacks.{' '}
                <button type="button" onClick={feedback.retry} className="font-medium underline focus-ring">Tentar de novo</button>
              </ErrorBanner>
            ) : feedback.value && feedback.value.length > 0 ? (
              <ul className="flex flex-col gap-2">
                {feedback.value.map((item) => <FeedbackItem key={item.id} item={item} isNew={news.has(item.id)} />)}
              </ul>
            ) : (
              <EmptyState size="compact" illustration="chat" title="Nada enviado ainda" description="O que você mandar aparece aqui, com a situação e a resposta da equipe." />
            )}
          </section>
        </div>
      </div>
    </main>
  );
}

function FeedbackForm() {
  const titleId = useId();
  const bodyId = useId();
  const [category, setCategory] = useState<FeedbackCategory>('idea');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const titleOk = title.trim().length >= FEEDBACK_TITLE_MIN;
  const bodyOk = body.trim().length >= FEEDBACK_BODY_MIN;

  async function submit() {
    if (!titleOk || !bodyOk || sending) return;
    setSending(true);
    setError(null);
    try {
      await sendFeedback({ category, title: title.trim(), body: body.trim() });
      setTitle('');
      setBody('');
      setSent(true);
      announce('Feedback enviado');
    } catch (err) {
      setError(describeError(err));
    } finally {
      setSending(false);
    }
  }

  return (
    <section aria-labelledby="feedback-new" className="flex flex-col gap-4 rounded-2xl border border-border-default bg-bg-card p-4 md:p-5">
      <h2 id="feedback-new" className="text-body font-semibold text-text-strong">Novo feedback</h2>
      <form className="flex flex-col gap-4" onSubmit={(event) => { event.preventDefault(); void submit(); }}>
        <div role="radiogroup" aria-label="Tipo" className="grid grid-cols-3 gap-2">
          {FEEDBACK_CATEGORIES.map((option) => {
            const Icon = option.icon;
            const checked = category === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={checked}
                onClick={() => { setCategory(option.value); setSent(false); }}
                className={cn(
                  'flex min-w-0 flex-col items-center gap-1 rounded-xl border px-2 py-3 text-center transition-colors focus-ring',
                  checked ? 'border-accent-primary bg-accent-primary/12 text-text-primary' : 'border-border-default text-text-secondary hover:bg-fill-hover hover:text-text-primary',
                )}
              >
                <Icon size={22} weight={checked ? 'fill' : 'regular'} aria-hidden />
                <span className="text-label font-semibold">{option.label}</span>
                <span className="text-caption text-text-muted max-sm:hidden">{option.hint}</span>
              </button>
            );
          })}
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={titleId} className="text-label font-medium text-text-secondary">Título</label>
          <Input id={titleId} value={title} onChange={(e) => { setTitle(e.target.value); setSent(false); }} maxLength={FEEDBACK_TITLE_MAX} disabled={sending}
            placeholder={category === 'problem' ? 'Ex.: O áudio cai quando troco de aba' : 'Ex.: Poder fixar conversas no topo'} />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={bodyId} className="text-label font-medium text-text-secondary">Descrição</label>
          <Textarea id={bodyId} value={body} onChange={(e) => { setBody(e.target.value); setSent(false); }} maxLength={FEEDBACK_BODY_MAX} rows={5} disabled={sending}
            placeholder={category === 'problem' ? 'O que aconteceu, o que você esperava e como repetir.' : 'Conte com detalhes o que você gostaria.'}
            className="min-h-28 resize-y" />
          <span className="self-end text-caption tabular-nums text-text-muted">{body.length}/{FEEDBACK_BODY_MAX}</span>
        </div>
        {error && <p role="alert" className="text-label text-red-text">{error}</p>}
        <div className="flex flex-wrap items-center justify-end gap-3">
          {sent && <span role="status" className="text-label text-green">Recebemos! Acompanhe abaixo.</span>}
          <Button type="submit" disabled={!titleOk || !bodyOk || sending}>{sending ? 'Enviando…' : 'Enviar feedback'}</Button>
        </div>
      </form>
    </section>
  );
}

function StatusPill({ status }: { status: OwnFeedback['status'] }) {
  const { label, tone } = FEEDBACK_STATUS[status];
  return (
    <span className="inline-flex flex-none items-center gap-1.5 rounded-full border border-(--tone)/40 bg-(--tone)/12 px-2 py-0.5 text-caption font-semibold text-text-primary" style={{ '--tone': tone } as CSSProperties}>
      <span aria-hidden className="size-1.5 rounded-full bg-(--tone)" />
      {label}
    </span>
  );
}

function FeedbackItem({ item, isNew }: { item: OwnFeedback; isNew: boolean }) {
  const [open, setOpen] = useState(isNew);
  const detailsId = useId();
  return (
    <li className={cn('rounded-xl border bg-bg-card transition-colors', isNew ? 'border-accent-primary/60' : 'border-border-default')}>
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-controls={detailsId}
        className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left focus-ring">
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="flex min-w-0 items-center gap-2">
            {isNew && <span className="flex-none rounded-full bg-accent-primary px-1.5 py-px text-micro font-bold uppercase text-white">Novidade</span>}
            <span className="truncate text-body font-semibold text-text-strong">{item.title}</span>
          </span>
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-caption text-text-muted">
            <span>{feedbackCategoryLabel(item.category)}</span>
            <span aria-hidden>·</span>
            <time dateTime={item.createdAt}>{SENT_AT.format(new Date(item.createdAt))}</time>
            {item.response && <><span aria-hidden>·</span><span className="text-accent-text">Respondido</span></>}
          </span>
        </span>
        <StatusPill status={item.status} />
        <CaretDownIcon size={16} aria-hidden className={cn('flex-none text-text-muted transition-transform duration-150 motion-reduce:transition-none', open && 'rotate-180')} />
      </button>
      {open && (
        <div id={detailsId} className="flex flex-col gap-3 border-t border-border-subtle px-4 py-3">
          <p className="whitespace-pre-wrap break-words text-label text-text-secondary">{item.body}</p>
          <p className="text-caption text-text-muted">{FEEDBACK_STATUS[item.status].description}</p>
          {item.response && (
            <div className="rounded-lg border-l-4 border-accent-primary bg-fill-subtle px-3 py-2">
              <p className="text-caption font-semibold text-accent-text">
                Resposta da equipe{item.respondedAt ? ` · ${SENT_AT.format(new Date(item.respondedAt))}` : ''}
              </p>
              <p className="mt-1 whitespace-pre-wrap break-words text-label text-text-primary">{item.response}</p>
            </div>
          )}
        </div>
      )}
    </li>
  );
}
