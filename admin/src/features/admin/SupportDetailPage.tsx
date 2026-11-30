import { useState } from 'react';
import { useParams } from 'react-router';
import { SupportIcon } from '@/shared/ui/icons';
import { Button } from '@/shared/ui/primitives/button';
import { Textarea } from '@/shared/ui/primitives/textarea';
import { cn } from '@/shared/lib/utils';
import { SUPPORT_STATUSES, SUPPORT_STATUS_EFFECT, SUPPORT_STATUS_TEXT, supportCategoryLabel } from '@/features/support/supportText';
import { fetchAdminSupportTicket, replyToSupportTicket, setSupportTicketStatus } from './adminApi';
import type { AdminSupportDetail, SupportStatus } from './adminApi';
import { AdminEntityHeader } from './AdminEntityHeader';
import { AdminFieldRow, AdminFields, AdminSection } from './AdminSection';
import { formatWhen } from './adminFormat';
import { describeAdminError } from './adminErrors';
import { AdminTextLink, AuditList, Badge, DetailStatusView, RefreshFailedNotice, AdminBackLink } from './adminUi';
import { RESTORE_LIST, useAdminBack } from './useAdminBack';
import { useAdminDetail } from './useAdminDetail';
import { AdminDetailSkeleton } from './AdminSkeletons';

const MAX_MESSAGE = 4000;

/** Keyed by id so a different ticket never inherits a half-written answer. */
export function SupportDetailPage() {
  const { id = '' } = useParams();
  return <SupportDetail key={id} id={id} />;
}

function SupportDetail({ id }: { id: string }) {
  const back = useAdminBack('/admin/support');
  const { data, status, refresh, mutate, refreshing, refreshFailed, reload } = useAdminDetail(id, fetchAdminSupportTicket);

  if (!data) return <DetailStatusView status={status} missing="Ticket não encontrado." failed="Não foi possível carregar o ticket." backTo={back} backLabel="Voltar" onRetry={reload} skeleton={<AdminDetailSkeleton tabs={false} />} />;

  const { ticket, messages, history } = data;
  return (
    <div className="flex flex-col gap-6">
      <AdminBackLink to={back} state={RESTORE_LIST}>Suporte</AdminBackLink>
      {refreshFailed && <RefreshFailedNotice refreshing={refreshing} onRetry={() => void refresh()} />}

      <AdminEntityHeader
        avatar={<span className="flex size-16 items-center justify-center rounded-full bg-fill-active text-text-muted"><SupportIcon size={28} aria-hidden /></span>}
        title={ticket.subject}
        subtitle={`${supportCategoryLabel(ticket.category)} · ${formatWhen(ticket.createdAt)}`}
        id={ticket.id}
        badges={<Badge value={ticket.status} label={SUPPORT_STATUS_TEXT[ticket.status]} />}
      />

      <AdminSection title="Conversa">
        <AdminFields>
          <AdminFieldRow label="Aberto por">
            {ticket.author ? <AdminTextLink to={`/admin/users/${ticket.authorId}`}>@{ticket.author}</AdminTextLink> : 'conta apagada'}
          </AdminFieldRow>
          <AdminFieldRow label="Aberto em">{formatWhen(ticket.createdAt)}</AdminFieldRow>
        </AdminFields>
        <ol aria-label="Mensagens" className="mt-4 flex flex-col gap-3">
          {messages.map((message) => (
            <li key={message.id} className={cn('flex flex-col gap-1 rounded-md p-3', message.fromTeam ? 'border-l-4 border-primary bg-fill-subtle' : 'bg-fill-inset')}>
              <p className="flex flex-wrap items-center gap-x-2 text-caption">
                <span className="font-semibold text-text-primary">
                  {message.fromTeam ? `Equipe${message.author ? ` · @${message.author}` : ''}` : message.author ? `@${message.author}` : 'conta apagada'}
                </span>
                <time dateTime={message.createdAt} className="text-text-muted">{formatWhen(message.createdAt)}</time>
              </p>
              <p className="whitespace-pre-wrap break-words text-label text-text-primary">{message.body}</p>
            </li>
          ))}
        </ol>
      </AdminSection>

      <ReplyForm detail={data}
        onReply={(input) => mutate(() => replyToSupportTicket(ticket.id, input))}
        onStatus={(next) => mutate(() => setSupportTicketStatus(ticket.id, next))} />

      <AdminSection title="Histórico" description="Cada resposta e mudança de situação, da mais recente à mais antiga.">
        <AuditList items={history} empty="Nenhuma mudança ainda" compact />
      </AdminSection>
    </div>
  );
}

/** The answer and the status it leaves, sent together; or only the status, without writing. */
function ReplyForm({ detail, onReply, onStatus }: {
  detail: AdminSupportDetail;
  onReply: (input: { body: string; status: SupportStatus }) => Promise<void>;
  onStatus: (status: SupportStatus) => Promise<void>;
}) {
  const current = detail.ticket.status;
  // an answer usually hands the ticket to its author
  const [status, setStatus] = useState<SupportStatus>(current === 'resolved' ? 'resolved' : 'waiting_user');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const text = body.trim();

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
    <AdminSection title="Responder" description="A pessoa lê a resposta e a situação nas configurações do app, como Equipe Overcord. Seu nome não aparece para ela.">
      <form className="flex flex-col gap-4" onSubmit={(event) => {
        event.preventDefault();
        if (text) void run(async () => { await onReply({ body: text, status }); setBody(''); }, 'Resposta enviada. A pessoa já pode ver.');
      }}>
        <div className="flex flex-col gap-1.5">
          <label className="flex flex-col gap-1.5 text-label text-text-muted">
            Resposta
            <Textarea value={body} onChange={(e) => { setBody(e.target.value); setSaved(null); }} maxLength={MAX_MESSAGE} rows={5} disabled={busy}
              placeholder="Ex.: Oi! Confira a caixa de spam; se não estiver lá, peça um novo código." className="resize-y border-border bg-fill-subtle" />
          </label>
          <span className="self-end text-caption tabular-nums text-text-muted">{body.length}/{MAX_MESSAGE}</span>
        </div>
        <fieldset className="grid gap-1 @[560px]:grid-cols-2">
          <legend className="mb-1 text-body font-medium text-text-primary">Situação</legend>
          {SUPPORT_STATUSES.map((value) => (
            <label key={value} className="flex cursor-pointer items-start gap-3 rounded-md px-2 py-2 hover:bg-fill-subtle has-[:checked]:bg-fill-hover has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring">
              <input type="radio" name="support-status" value={value} checked={status === value} onChange={() => { setStatus(value); setSaved(null); }} className="mt-1" />
              <span className="min-w-0">
                <span className="block text-label font-medium text-text-primary">{SUPPORT_STATUS_TEXT[value]}{value === current ? ' (atual)' : ''}</span>
                <span className="block text-caption text-text-muted">{SUPPORT_STATUS_EFFECT[value]}</span>
              </span>
            </label>
          ))}
        </fieldset>
        {error && <p role="alert" className="text-label text-red-text">{error}</p>}
        <div className="flex flex-wrap items-center justify-end gap-3">
          {saved && <span role="status" className="text-label text-green">{saved}</span>}
          <Button type="button" variant="secondary" disabled={busy || status === current}
            onClick={() => void run(() => onStatus(status), 'Situação alterada. A pessoa já pode ver.')}>
            Só mudar a situação
          </Button>
          <Button type="submit" disabled={busy || !text}>{busy ? 'Enviando…' : 'Responder e avisar'}</Button>
        </div>
      </form>
    </AdminSection>
  );
}
