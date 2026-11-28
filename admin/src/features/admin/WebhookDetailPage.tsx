import { useCallback, useState } from 'react';
import { useParams } from 'react-router';
import { Avatar } from '@/shared/Avatar';
import { Button } from '@/shared/ui/primitives/button';
import { useCursorList } from '@/shared/hooks/useCursorList';
import { fetchAdminWebhook, fetchAudit, revokeWebhook } from './adminApi';
import { AdminDetailTabs } from './AdminDetailTabs';
import { AdminEntityHeader } from './AdminEntityHeader';
import { AdminActionRow, AdminFieldRow, AdminFields, AdminSection } from './AdminSection';
import { ReasonDialog } from './ReasonDialog';
import { formatWhen } from './adminFormat';
import { AuditList, Badge, DetailStatusView, ListChrome, RefreshFailedNotice, AdminBackLink } from './adminUi';
import { RESTORE_LIST, useAdminBack } from './useAdminBack';
import { useAdminDetail } from './useAdminDetail';
import { useAdminQuery } from './useAdminQuery';
import type { QuerySchema } from './useAdminQuery';
import { AuditListSkeleton } from './AdminSkeletons';
import { AppLink } from '@/shared/ui/app-link';

const TABS = ['overview', 'moderation', 'history'] as const;
type Tab = (typeof TABS)[number];
const QUERY: QuerySchema<'tab'> = { tab: { default: 'overview', allowed: TABS } };

/** Keyed by id so a different webhook never inherits an open dialog. */
export function WebhookDetailPage() {
  const { id = '' } = useParams();
  return <WebhookDetail key={id} id={id} />;
}

/** The whole audit trail of the webhook, by cursor. `revision` re-reads it after something changed. */
function WebhookHistory({ id, revision }: { id: string; revision: string }) {
  const fetchPage = useCallback((cursor: string | null) => fetchAudit({ targetType: 'webhook', targetId: id }, cursor), [id]);
  const list = useCursorList(fetchPage, id, { getKey: (row) => row.id, revision });
  return (
    <AdminSection title="Histórico completo" description="Tudo o que a administração registrou sobre este webhook, da ação mais recente à mais antiga.">
      <ListChrome list={list} empty={{ title: 'Nenhuma ação registrada sobre este webhook', compact: true }} skeleton={<AuditListSkeleton />}><AuditList items={list.items} /></ListChrome>
    </AdminSection>
  );
}

/** Administrative detail of a channel webhook. Suspending or deleting it is
 * the server's business (suspend the server, or its managers delete it);
 * the admin's lever here is cutting off a leaked URL. */
function WebhookDetail({ id }: { id: string }) {
  const back = useAdminBack('/admin/webhooks');
  const { filters } = useAdminQuery(QUERY);
  const tab = filters.tab as Tab;
  const { data: detail, status, refresh, mutate, refreshing, refreshFailed, reload } = useAdminDetail(id, (webhookId) => fetchAdminWebhook(webhookId));
  const [revokeOpen, setRevokeOpen] = useState(false);

  if (!detail) return <DetailStatusView status={status} missing="Webhook não encontrado." failed="Não foi possível carregar o webhook." backTo={back} backLabel="Voltar" onRetry={reload} />;

  const { webhook } = detail;
  return (
    <div className="flex flex-col gap-6">
      <AdminBackLink to={back} state={RESTORE_LIST}>Webhooks</AdminBackLink>
      {refreshFailed && <RefreshFailedNotice refreshing={refreshing} onRetry={() => void refresh()} />}

      <AdminEntityHeader
        avatar={<Avatar id={webhook.id} name={webhook.name} avatar={webhook.avatar} size={72} />}
        title={webhook.name}
        id={webhook.id}
        badges={webhook.serverStatus === 'suspended' ? <Badge value="suspended" /> : undefined}
      />

      <AdminDetailTabs<Tab>
        label="Seções do webhook"
        active={tab}
        defaultTab="overview"
        tabs={[
          { id: 'overview', label: 'Resumo' },
          { id: 'moderation', label: 'Moderação' },
          { id: 'history', label: 'Histórico' },
        ]}
      />

      {tab === 'overview' && (
        <AdminSection title="Webhook" description="O token nunca é mostrado aqui: só quem gerencia o canal vê a URL, ao gerá-la.">
          <AdminFields>
            <AdminFieldRow label="Publica em">
              <AppLink to={`/admin/servers/${webhook.serverId}`} className="hover:underline">#{webhook.channelName} · {webhook.serverName}</AppLink>
            </AdminFieldRow>
            <AdminFieldRow label="Criado em">{formatWhen(webhook.createdAt)}</AdminFieldRow>
            <AdminFieldRow label="URL gerada em">{formatWhen(webhook.tokenRotatedAt)}</AdminFieldRow>
            <AdminFieldRow label="Último uso">{webhook.lastUsedAt ? formatWhen(webhook.lastUsedAt) : 'nunca'}</AdminFieldRow>
            <AdminFieldRow label="Mensagens">{`${webhook.messageCount} no total · ${webhook.messagesLast24h} nas últimas 24h`}</AdminFieldRow>
          </AdminFields>
        </AdminSection>
      )}

      {tab === 'moderation' && (
        <AdminSection danger title="Zona de perigo" description="Ações que não têm volta.">
          <AdminActionRow title="Revogar o webhook" description="A URL atual para de funcionar na hora. Para voltar a receber avisos, quem gerencia o canal precisa gerar uma nova URL.">
            <Button type="button" size="sm" variant="destructive" onClick={() => setRevokeOpen(true)}>Revogar webhook</Button>
          </AdminActionRow>
        </AdminSection>
      )}

      {tab === 'history' && <WebhookHistory id={webhook.id} revision={detail.history[0]?.id ?? ''} />}

      <ReasonDialog open={revokeOpen} onOpenChange={setRevokeOpen} title="Revogar webhook"
        description="A URL atual para de funcionar na hora. Quem gerencia o canal precisa gerar uma nova para voltar a receber avisos." confirmLabel="Revogar" destructive
        onSubmit={(reason) => mutate(() => revokeWebhook(webhook.id, reason))} />
    </div>
  );
}
