import { useTranslation } from 'react-i18next';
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
  const { t: translateUi } = useTranslation('community');
  const fetchPage = useCallback((cursor: string | null) => fetchAudit({ targetType: 'webhook', targetId: id }, cursor), [id]);
  const list = useCursorList(fetchPage, id, { getKey: (row) => row.id, revision });
  return (
    <AdminSection title={translateUi('fullHistory')} description={translateUi('everythingTheAdministrationHasRecordedAboutThisWebhookFromTheMost')}>
      <ListChrome list={list} empty={{ title: translateUi('noRegisteredActionOnThisWebhook'), compact: true }} skeleton={<AuditListSkeleton />}><AuditList items={list.items} /></ListChrome>
    </AdminSection>
  );
}

/** Administrative detail of a channel webhook. Suspending or deleting it is
 * the server's business (suspend the server, or its managers delete it);
 * the admin's lever here is cutting off a leaked URL. */
function WebhookDetail({ id }: { id: string }) {
  const { t: translateUi } = useTranslation('community');
  const back = useAdminBack('/admin/webhooks');
  const { filters } = useAdminQuery(QUERY);
  const tab = filters.tab as Tab;
  const { data: detail, status, refresh, mutate, refreshing, refreshFailed, reload } = useAdminDetail(id, (webhookId) => fetchAdminWebhook(webhookId));
  const [revokeOpen, setRevokeOpen] = useState(false);

  if (!detail) return <DetailStatusView status={status} missing={translateUi('webhookNotFound')} failed={translateUi('couldNotLoadWebhook')} backTo={back} backLabel={translateUi('back')} onRetry={reload} />;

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
        label={translateUi('webhookSections')}
        active={tab}
        defaultTab="overview"
        tabs={[
          { id: 'overview', label: translateUi('summary') },
          { id: 'moderation', label: translateUi('moderation') },
          { id: 'history', label: translateUi('history') },
        ]}
      />

      {tab === 'overview' && (
        <AdminSection title="Webhook" description={translateUi('theTokenIsNeverShownHereOnlyThoseWhoManageThe')}>
          <AdminFields>
            <AdminFieldRow label={translateUi('postsTo')}>
              <AppLink to={`/admin/servers/${webhook.serverId}`} className="hover:underline">#{webhook.channelName} · {webhook.serverName}</AppLink>
            </AdminFieldRow>
            <AdminFieldRow label={translateUi('createdIn')}>{formatWhen(webhook.createdAt)}</AdminFieldRow>
            <AdminFieldRow label={translateUi('urlGeneratedOn')}>{formatWhen(webhook.tokenRotatedAt)}</AdminFieldRow>
            <AdminFieldRow label={translateUi('lastUse')}>{webhook.lastUsedAt ? formatWhen(webhook.lastUsedAt) : translateUi('never')}</AdminFieldRow>
            <AdminFieldRow label={translateUi('messages')}>{translateUi('messagecountInTotalMessageslast24hInTheLastH', { messageCount: webhook.messageCount, messagesLast24h: webhook.messagesLast24h })}</AdminFieldRow>
          </AdminFields>
        </AdminSection>
      )}

      {tab === 'moderation' && (
        <AdminSection danger title={translateUi('dangerZone')} description={translateUi('actionsThatHaveNoTurningBack')}>
          <AdminActionRow title={translateUi('revokeTheWebhook')} description={translateUi('theCurrentUrlStopsWorkingOnTimeToGetBackNotices')}>
            <Button type="button" size="sm" variant="destructive" onClick={() => setRevokeOpen(true)}>{translateUi('revokeWebhook')}</Button>
          </AdminActionRow>
        </AdminSection>
      )}

      {tab === 'history' && <WebhookHistory id={webhook.id} revision={detail.history[0]?.id ?? ''} />}

      <ReasonDialog open={revokeOpen} onOpenChange={setRevokeOpen} title={translateUi('revokeWebhook')}
        description={translateUi('theCurrentUrlStopsWorkingOnTimeWhoeverManagesTheChannel')} confirmLabel={translateUi('repeal')} destructive
        onSubmit={(reason) => mutate(() => revokeWebhook(webhook.id, reason))} />
    </div>
  );
}
