import { useId, useState } from 'react';
import { useParams } from 'react-router';
import { Button } from '@/shared/ui/primitives/button';
import { FEEDBACK_STATUS_EFFECT, FEEDBACK_STATUS_TEXT, feedbackCategoryLabel } from '@/features/feedback/feedbackText';
import { fetchAdminFeedback, reviewFeedback } from './adminApi';
import type { AdminFeedbackDetail, FeedbackStatus } from './adminApi';
import { AdminSection } from './AdminSection';
import { AdminComposer, AdminStatusPicker, AdminThreadFact, AdminThreadFacts, AdminThreadLayout, AdminThreadMessage, AdminThreadPanel, AdminThreadPerson, TEAM_NAME } from './AdminThread';
import { formatWhen } from './adminFormat';
import { describeAdminError } from './adminErrors';
import { AuditList, Badge, DetailStatusView, RefreshFailedNotice } from './adminUi';
import { useAdminBack } from './useAdminBack';
import { useAdminDetail } from './useAdminDetail';
import { AdminDetailSkeleton } from './AdminSkeletons';

const STATUSES: FeedbackStatus[] = ['open', 'reviewing', 'approved', 'declined'];
const STATUS_OPTIONS = STATUSES.map((value) => ({ value, label: FEEDBACK_STATUS_TEXT[value], effect: FEEDBACK_STATUS_EFFECT[value] }));
const MAX_RESPONSE = 2000;

/** Keyed by id so a different feedback never inherits a half-written answer. */
export function FeedbackDetailPage() {
  const { id = '' } = useParams();
  return <FeedbackDetail key={id} id={id} />;
}

/** A feedback is one message and at most one answer, drawn as the start of a conversation. */
function FeedbackDetail({ id }: { id: string }) {
  const back = useAdminBack('/admin/feedback');
  const { data, status, refresh, mutate, refreshing, refreshFailed, reload } = useAdminDetail(id, fetchAdminFeedback);

  if (!data) return <DetailStatusView status={status} missing="Feedback não encontrado." failed="Não foi possível carregar o feedback." backTo={back} backLabel="Voltar" onRetry={reload} skeleton={<AdminDetailSkeleton tabs={false} />} />;

  const { feedback: item, history } = data;
  return (
    <AdminThreadLayout
      back={back}
      backLabel="Feedback"
      title={item.title}
      status={<Badge value={item.status} label={FEEDBACK_STATUS_TEXT[item.status]} />}
      meta={[feedbackCategoryLabel(item.category), item.response ? 'Respondido' : 'Sem resposta']}
      side={(
        <>
          <AdminThreadFacts id={item.id} idLabel="Copiar ID do feedback" status={{ value: item.status, label: FEEDBACK_STATUS_TEXT[item.status] }}>
            <AdminThreadFact label="Tipo">{feedbackCategoryLabel(item.category)}</AdminThreadFact>
            <AdminThreadFact label="Enviado por"><AdminThreadPerson id={item.authorId} name={item.author} /></AdminThreadFact>
            <AdminThreadFact label="Recebido em">{formatWhen(item.createdAt)}</AdminThreadFact>
            {item.response && <AdminThreadFact label="Respondido em">{formatWhen(item.respondedAt)}</AdminThreadFact>}
          </AdminThreadFacts>
          <AdminSection title="Histórico" description="Mudanças de situação e respostas, da mais recente à mais antiga.">
            <AuditList items={history} empty="Nenhuma mudança ainda" compact />
          </AdminSection>
        </>
      )}
    >
      {refreshFailed && <RefreshFailedNotice refreshing={refreshing} onRetry={() => void refresh()} />}
      <AdminThreadPanel label="Feedback" composer={<ReviewForm detail={data} onSave={(review) => mutate(() => reviewFeedback(item.id, review))} />}>
        <ol aria-label="Mensagens" className="flex flex-col">
          <AdminThreadMessage author={{ id: item.authorId, name: item.author, team: false }} at={item.createdAt} body={item.body} />
          {item.response && (
            <AdminThreadMessage author={{ id: '', name: item.responder, team: true }} at={item.respondedAt ?? item.createdAt} body={item.response} />
          )}
        </ol>
      </AdminThreadPanel>
    </AdminThreadLayout>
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
  const fieldId = useId();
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
    <form className="flex flex-col gap-2.5" onSubmit={(event) => { event.preventDefault(); void save(); }}>
      <AdminComposer footer={(
        <>
          <AdminStatusPicker name="feedback-status" legend="Situação" value={status} current={item.status} options={STATUS_OPTIONS} disabled={busy}
            onChange={(next) => { setStatus(next); setSaved(false); }} />
          <Button type="submit" className="ml-auto" disabled={!changed || busy}>{busy ? 'Salvando…' : 'Salvar e avisar'}</Button>
        </>
      )}>
        <label className="sr-only" htmlFor={fieldId}>Resposta para quem enviou (opcional)</label>
        <textarea id={fieldId} value={response} onChange={(e) => { setResponse(e.target.value); setSaved(false); }} maxLength={MAX_RESPONSE} rows={3} disabled={busy}
          placeholder={item.response ? 'Editar a resposta' : `Responder como ${TEAM_NAME} (opcional)`}
          className="field-sizing-content max-h-80 min-h-20 w-full resize-none bg-transparent px-3.5 pt-3 pb-2 text-label leading-relaxed text-text-primary outline-none placeholder:text-text-muted disabled:opacity-50" />
      </AdminComposer>
      <div className="flex min-h-5 flex-wrap items-center justify-between gap-x-3 px-1 text-caption">
        {error ? <p role="alert" className="text-red-text">{error}</p>
          : saved && !changed ? <span role="status" className="text-green">Salvo. A pessoa já pode ver.</span>
            : <span className="text-text-muted">Quem enviou vê a situação e a resposta no app, como {TEAM_NAME}.</span>}
        <span className="tabular-nums text-text-faint">{response.length}/{MAX_RESPONSE}</span>
      </div>
    </form>
  );
}
