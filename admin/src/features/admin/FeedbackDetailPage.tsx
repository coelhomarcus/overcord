import { useState } from 'react';
import { useParams } from 'react-router';
import { PersonFeedbackIcon } from '@/shared/ui/icons';
import { Button } from '@/shared/ui/primitives/button';
import { Textarea } from '@/shared/ui/primitives/textarea';
import { FEEDBACK_STATUS_EFFECT, FEEDBACK_STATUS_TEXT, feedbackCategoryLabel } from '@/features/feedback/feedbackText';
import { fetchAdminFeedback, reviewFeedback } from './adminApi';
import type { AdminFeedbackDetail, FeedbackStatus } from './adminApi';
import { AdminEntityHeader } from './AdminEntityHeader';
import { AdminFieldRow, AdminFields, AdminSection } from './AdminSection';
import { formatWhen } from './adminFormat';
import { describeAdminError } from './adminErrors';
import { AdminTextLink, AuditList, Badge, DetailStatusView, RefreshFailedNotice, AdminBackLink } from './adminUi';
import { RESTORE_LIST, useAdminBack } from './useAdminBack';
import { useAdminDetail } from './useAdminDetail';
import { AdminDetailSkeleton } from './AdminSkeletons';

const STATUSES: FeedbackStatus[] = ['open', 'reviewing', 'approved', 'declined'];
const MAX_RESPONSE = 2000;

/** Keyed by id so a different feedback never inherits a half-written answer. */
export function FeedbackDetailPage() {
  const { id = '' } = useParams();
  return <FeedbackDetail key={id} id={id} />;
}

function FeedbackDetail({ id }: { id: string }) {
  const back = useAdminBack('/admin/feedback');
  const { data, status, refresh, mutate, refreshing, refreshFailed, reload } = useAdminDetail(id, fetchAdminFeedback);

  if (!data) return <DetailStatusView status={status} missing="Feedback não encontrado." failed="Não foi possível carregar o feedback." backTo={back} backLabel="Voltar" onRetry={reload} skeleton={<AdminDetailSkeleton tabs={false} />} />;

  const { feedback: item, history } = data;
  return (
    <div className="flex flex-col gap-6">
      <AdminBackLink to={back} state={RESTORE_LIST}>Feedback</AdminBackLink>
      {refreshFailed && <RefreshFailedNotice refreshing={refreshing} onRetry={() => void refresh()} />}

      <AdminEntityHeader
        avatar={<span className="flex size-16 items-center justify-center rounded-full bg-fill-active text-text-muted"><PersonFeedbackIcon size={28} aria-hidden /></span>}
        title={item.title}
        subtitle={`${feedbackCategoryLabel(item.category)} · ${formatWhen(item.createdAt)}`}
        id={item.id}
        badges={<Badge value={item.status} label={FEEDBACK_STATUS_TEXT[item.status]} />}
      />

      <AdminSection title="O que a pessoa escreveu">
        <p className="whitespace-pre-wrap break-words rounded-md bg-fill-inset p-3 text-label text-text-primary">{item.body}</p>
        <AdminFields>
          <AdminFieldRow label="Enviado por">
            {item.author ? <AdminTextLink to={`/admin/users/${item.authorId}`}>@{item.author}</AdminTextLink> : 'conta apagada'}
          </AdminFieldRow>
          <AdminFieldRow label="Recebido em">{formatWhen(item.createdAt)}</AdminFieldRow>
          {item.response && <AdminFieldRow label="Respondido por">{item.responder ? `@${item.responder}` : '-'}{item.respondedAt ? ` · ${formatWhen(item.respondedAt)}` : ''}</AdminFieldRow>}
        </AdminFields>
      </AdminSection>

      <ReviewForm detail={data} onSave={(review) => mutate(() => reviewFeedback(item.id, review))} />

      <AdminSection title="Histórico" description="Cada mudança de situação ou resposta, da mais recente à mais antiga.">
        <AuditList items={history} empty="Nenhuma mudança ainda" compact />
      </AdminSection>
    </div>
  );
}

/** The status and the answer go together: one save, and the person who sent it is told. */
function ReviewForm({ detail, onSave }: { detail: AdminFeedbackDetail; onSave: (review: { status: FeedbackStatus; response: string }) => Promise<void> }) {
  const item = detail.feedback;
  const [status, setStatus] = useState<FeedbackStatus>(item.status === 'open' ? 'reviewing' : item.status);
  const [response, setResponse] = useState(item.response);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const changed = status !== item.status || response.trim() !== item.response;

  async function save() {
    if (!changed || busy) return;
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      await onSave({ status, response: response.trim() });
      setSaved(true);
    } catch (err) {
      setError(describeAdminError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminSection title="Situação e resposta" description="Quem enviou vê a situação e a sua resposta na página de Feedback do app. Seu nome não aparece para a pessoa.">
      <form className="flex flex-col gap-4" onSubmit={(event) => { event.preventDefault(); void save(); }}>
        <fieldset className="grid gap-1 @[560px]:grid-cols-2">
          <legend className="mb-1 text-body font-medium text-text-primary">Situação</legend>
          {STATUSES.map((value) => (
            <label key={value} className="flex cursor-pointer items-start gap-3 rounded-md px-2 py-2 hover:bg-fill-subtle has-[:checked]:bg-fill-hover has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring">
              <input type="radio" name="feedback-status" value={value} checked={status === value} onChange={() => { setStatus(value); setSaved(false); }} className="mt-1" />
              <span className="min-w-0">
                <span className="block text-label font-medium text-text-primary">{FEEDBACK_STATUS_TEXT[value]}</span>
                <span className="block text-caption text-text-muted">{FEEDBACK_STATUS_EFFECT[value]}</span>
              </span>
            </label>
          ))}
        </fieldset>
        <div className="flex flex-col gap-1.5">
          <label className="flex flex-col gap-1.5 text-label text-text-muted">
            Resposta para quem enviou (opcional)
            <Textarea value={response} onChange={(e) => { setResponse(e.target.value); setSaved(false); }} maxLength={MAX_RESPONSE} rows={4} disabled={busy}
              placeholder="Ex.: Obrigado! Isso entra na próxima atualização." className="resize-y border-border bg-fill-subtle" />
          </label>
          <span className="self-end text-caption tabular-nums text-text-muted">{response.length}/{MAX_RESPONSE}</span>
        </div>
        {error && <p role="alert" className="text-label text-red-text">{error}</p>}
        <div className="flex items-center justify-end gap-3">
          {saved && !changed && <span role="status" className="text-label text-green">Salvo. A pessoa já pode ver.</span>}
          <Button type="submit" disabled={!changed || busy}>{busy ? 'Salvando…' : 'Salvar e avisar'}</Button>
        </div>
      </form>
    </AdminSection>
  );
}
