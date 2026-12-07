import { useTranslation } from 'react-i18next';
import { useId, useState } from 'react';
import { useParams } from 'react-router';
import { Button } from '@/shared/ui/primitives/button';
import { plural } from '@/shared/lib/plural';
import { SUPPORT_STATUSES, getSupportStatusEffect, getSupportStatusText, supportCategoryLabel } from '@/features/support/supportText';
import { fetchAdminSupportTicket, replyToSupportTicket, setSupportTicketStatus } from './adminApi';
import type { AdminSupportDetail, SupportStatus } from './adminApi';
import { AdminSection } from './AdminSection';
import { AdminComposer, AdminStatusPicker, AdminThreadFact, AdminThreadFacts, AdminThreadLayout, AdminThreadMessage, AdminThreadPanel, AdminThreadPerson, getTeamName } from './AdminThread';
import { continuesRun } from './threadRuns';
import { formatWhen } from './adminFormat';
import { describeAdminError } from './adminErrors';
import { AuditList, Badge, DetailStatusView, RefreshFailedNotice } from './adminUi';
import { useAdminBack } from './useAdminBack';
import { useAdminDetail } from './useAdminDetail';
import { AdminDetailSkeleton } from './AdminSkeletons';

const MAX_MESSAGE = 4000;
const STATUS_OPTIONS = SUPPORT_STATUSES.map((value) => ({ value, label: getSupportStatusText()[value], effect: getSupportStatusEffect()[value] }));

/** Keyed by id so a different ticket never inherits a half-written answer. */
export function SupportDetailPage() {
  const { id = '' } = useParams();
  return <SupportDetail key={id} id={id} />;
}

function SupportDetail({ id }: { id: string }) {
  const { t: translateUi } = useTranslation('support');
  const back = useAdminBack('/admin/support');
  const { data, status, refresh, mutate, refreshing, refreshFailed, reload } = useAdminDetail(id, fetchAdminSupportTicket);

  if (!data) return <DetailStatusView status={status} missing={translateUi('ticketNotFound')} failed={translateUi('couldNotLoadTicket')} backTo={back} backLabel={translateUi('back')} onRetry={reload} skeleton={<AdminDetailSkeleton tabs={false} />} />;

  const { ticket, messages, history } = data;
  return (
    <AdminThreadLayout
      back={back}
      backLabel={translateUi('support')}
      title={ticket.subject}
      status={<Badge value={ticket.status} label={getSupportStatusText(translateUi)[ticket.status]} />}
      meta={[supportCategoryLabel(ticket.category), `${ticket.messageCount} ${plural(ticket.messageCount, translateUi('message'), translateUi('messages'))}`]}
      side={(
        <>
          <AdminThreadFacts id={ticket.id} idLabel="Copiar ID do ticket" status={{ value: ticket.status, label: getSupportStatusText(translateUi)[ticket.status] }}>
            <AdminThreadFact label={translateUi('type')}>{supportCategoryLabel(ticket.category)}</AdminThreadFact>
            <AdminThreadFact label={translateUi('openBy')}><AdminThreadPerson id={ticket.authorId} name={ticket.author} /></AdminThreadFact>
            <AdminThreadFact label={translateUi('opened')}>{formatWhen(ticket.createdAt)}</AdminThreadFact>
            <AdminThreadFact label={translateUi('lastMessage')}>{formatWhen(ticket.lastMessageAt)}</AdminThreadFact>
          </AdminThreadFacts>
          <AdminSection title={translateUi('history')} description={translateUi('responsesAndChangesInSituationFromTheLatestToTheOldest')}>
            <AuditList items={history} empty={translateUi('noChangeYet')} compact />
          </AdminSection>
        </>
      )}
    >
      {refreshFailed && <RefreshFailedNotice refreshing={refreshing} onRetry={() => void refresh()} />}
      <AdminThreadPanel label={translateUi('chat')} composer={(
        <ReplyForm detail={data}
          onReply={(input) => mutate(() => replyToSupportTicket(ticket.id, input))}
          onStatus={(next) => mutate(() => setSupportTicketStatus(ticket.id, next))} />
      )}>
        <ol aria-label={translateUi('messages2')} className="flex flex-col">
          {messages.map((message, index) => (
            <AdminThreadMessage key={message.id}
              author={{ id: ticket.authorId, name: message.author, team: message.fromTeam }}
              at={message.createdAt} body={message.body} continued={continuesRun(messages[index - 1], message)} />
          ))}
        </ol>
      </AdminThreadPanel>
    </AdminThreadLayout>
  );
}

/** The answer and the status it leaves, sent together; or only the status, without writing. */
function ReplyForm({ detail, onReply, onStatus }: {
  detail: AdminSupportDetail;
  onReply: (input: { body: string; status: SupportStatus }) => Promise<void>;
  onStatus: (status: SupportStatus) => Promise<void>;
}) {
  const { t: translateUi } = useTranslation('support');
  const current = detail.ticket.status;
  // an answer usually hands the ticket to its author
  const [status, setStatus] = useState<SupportStatus>(current === 'resolved' ? 'resolved' : 'waiting_user');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const text = body.trim();
  const fieldId = useId();

  async function run(action: () => Promise<void>, done: string) {
    if (busy) return;
    setBusy(true);
    setError(null);
    setSaved(null);
    try {
      await action();
      setSaved(done);
    } catch (err) {
      setError(describeAdminError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="flex flex-col gap-2.5" onSubmit={(event) => {
      event.preventDefault();
      if (text) void run(async () => { await onReply({ body: text, status }); setBody(''); }, translateUi('thePersonCanSeeItNow'));
    }}>
      <AdminComposer footer={(
        <>
          <AdminStatusPicker name="support-status" legend={translateUi('status')} value={status} current={current} options={STATUS_OPTIONS} disabled={busy}
            onChange={(next) => { setStatus(next); setSaved(null); }} />
          <div className="ml-auto flex flex-none items-center gap-2">
            <Button type="button" variant="ghost" disabled={busy || status === current}
              onClick={() => void run(() => onStatus(status), translateUi('thePersonCanSeeItNow2'))}>
              {translateUi('justChangeTheSituation')}
            </Button>
            <Button type="submit" disabled={busy || !text}>{busy ? translateUi('sending') : translateUi('answerAndWarn')}</Button>
          </div>
        </>
      )}>
        <label className="sr-only" htmlFor={fieldId}>{translateUi('response')}</label>
        <textarea id={fieldId} value={body} onChange={(e) => { setBody(e.target.value); setSaved(null); }} maxLength={MAX_MESSAGE} rows={3} disabled={busy}
          placeholder={translateUi('replyAsValue1', { value1: getTeamName(translateUi) })}
          className="field-sizing-content max-h-80 min-h-20 w-full resize-none bg-transparent px-3.5 pt-3 pb-2 text-label leading-relaxed text-text-primary outline-none placeholder:text-text-muted disabled:opacity-50" />
      </AdminComposer>
      <div className="flex min-h-5 flex-wrap items-center justify-between gap-x-3 px-1 text-caption">
        {error ? <p role="alert" className="text-red-text">{error}</p>
          : saved ? <span role="status" className="text-green">{saved}</span>
            : <span className="text-text-muted">{translateUi('oneReadsHow')} {getTeamName(translateUi)}{translateUi('herNameDoesnTShowUpToHer')}</span>}
        <span className="tabular-nums text-text-faint">{body.length}/{MAX_MESSAGE}</span>
      </div>
    </form>
  );
}
