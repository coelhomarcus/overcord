import { i18n as uiI18n } from '@/shared/i18n';
import { useTranslation } from 'react-i18next';
import { useState } from 'react';
import { Button } from '@/shared/ui/primitives/button';
import { RefreshIcon } from '@/shared/ui/icons';
import { cn } from '@/shared/lib/utils';
import { formatFileSize } from '@/shared/lib/formatBytes';
import { AdminNotice } from './AdminNotice';
import { AdminCapacityBar } from './AdminCapacityBar';
import { DonutChart, RadialGauge, UnboundedFigure } from './AdminCharts';
import { sweepOrphans } from './adminApi';
import type { RetentionInfo, SweepResult } from './adminApi';
import { AdminActionRow, AdminFieldRow, AdminFields, AdminPageTitle, AdminSection } from './AdminSection';
import { ReasonDialog } from './ReasonDialog';
import { describeAdminError } from './adminErrors';
import { formatUptime, formatWhen } from './adminFormat';
import { AdminTextLink, DetailStatusView } from './adminUi';
import { AdminSectionsSkeleton } from './AdminSkeletons';
import { useAdminSystem } from './adminResources';
import { plural } from '@/shared/lib/plural';
import { currentLocale } from '@/shared/lib/locale';

/** What each table the retention sweep trims holds; a table without a name shows its key. */
function getRetentionTableLabel(translate = uiI18n.getFixedT(null, 'operations')): Partial<Record<string, string>> {
  return {
    admin_audit_logs: translate('optionAuditOfTheBody'),
    server_audit_logs: translate('optionServerAudit'),
    data_repairs: translate('optionMigrationDataRepairs'),
    notifications_read: translate('optionReadNotifications'),
    notifications_unread: translate('optionUnreadNotifications'),
    outbox_events: 'Fila de eventos entregues',
    external_api_usage: 'Uso de APIs externas',
  };
}

const AUDIT_SWEEP_FAILURES = '/admin/audit?action=storage.orphan_delete';

function useGraceText() {
  const { t: translateUi } = useTranslation('operations');
  return (graceMs: number | undefined): string => {
    if (!graceMs || graceMs <= 0) return translateUi('onlyOldEnoughFilesAreConsideredTheRecentOnesCanBe');
    const hours = graceMs / 3_600_000;
    return Number.isInteger(hours) ? plural(hours, translateUi('onlyFilesWithMoreThanHoursTimeAreConsideredMostRecent', { hours }), translateUi('onlyFilesWithMoreThanHoursHoursAreConsideredMostRecent', { hours })) : translateUi('onlyFilesWithMoreThanValue1MinutesAreConsideredTheLatest', { value1: Math.round(graceMs / 60_000) });
  };
}

function StorageMeter({ used, max }: { used: number; max: number }) {
  const { t: translateUi } = useTranslation('operations');
  if (!(max > 0)) return <p className="text-body text-text-secondary">{translateUi('value1InUseStorageLimitHasNotBeenReported', { value1: formatFileSize(used, currentLocale()) })}</p>;
  const percent = Math.round((used / max) * 100);
  return (
    <div className="flex flex-col gap-3">
      <p className="text-body font-medium text-text-primary">{`${formatFileSize(used, currentLocale())} de ${formatFileSize(max, currentLocale())} (${percent}%)`}</p>
      <AdminCapacityBar value={used} max={max} label={translateUi('storageOfInstance')} valueText={`${percent}% do limite em uso`} />
    </div>
  );
}

function SweepCard({ title, result, tone }: { title: string; result: SweepResult; tone?: 'danger' }) {
  const { t: translateUi } = useTranslation('operations');
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-border-divider bg-fill-subtle p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-body font-medium text-text-primary">{title}</p>
        <p className="text-caption text-text-muted">{`em ${formatWhen(result.at)}`}</p>
      </div>
      <p className="text-label text-text-secondary">
        {translateUi('orphancountOrphanedFileSValue2BetweenScannedOnDisk', { orphanCount: result.orphanCount, value2: formatFileSize(result.orphanBytes), scanned: result.scanned })}
        {result.recent > 0 ? translateUi('recentRecentSSavedByTheDeficiency', { recent: result.recent }) : ''}
        {result.missingFiles > 0 ? translateUi('missingfilesRecordSInTheDatabaseWithoutFileOnDiskOnly', { missingFiles: result.missingFiles }) : ''}
      </p>
      {!result.dryRun && (
        <p className={tone === 'danger' ? 'text-label text-red-text' : 'text-label text-text-secondary'}>
          {translateUi('deletedDeletedFailedFailed', { deleted: result.deleted, failed: result.failed })}
        </p>
      )}
    </div>
  );
}

function RetentionSection({ retention }: { retention: RetentionInfo }) {
  const { t: translateUi } = useTranslation('operations');
  const last = retention.last;
  const lastByKey = new Map(last?.targets.map((target) => [target.key, target]));
  const totalDeleted = last?.targets.reduce((sum, target) => sum + target.deleted, 0) ?? 0;
  return (
    <AdminSection className="@[850px]:col-span-2" id="retention" title={translateUi('dataRetention')} description={translateUi('howLongEachTypeOfRecordIsKeptDailyScanningDeletes')}>
      <AdminFields>
        {retention.targets.map(({ key, days }) => {
          const result = lastByKey.get(key);
          return (
            <AdminFieldRow key={key} label={getRetentionTableLabel(translateUi)[key] ?? key}>
              {days > 0 ? plural(days, translateUi('daysDay', { days }), translateUi('daysDays', { days })) : 'guardado para sempre'}
              {result && result.deleted > 0 && <span className="text-text-muted"> · {`${result.deleted} apagado(s)`}</span>}
              {result?.failed && <span className="text-red-text"> {translateUi('failed2')}</span>}
            </AdminFieldRow>
          );
        })}
      </AdminFields>
      <p className="text-label text-text-muted">
        {last ? (totalDeleted > 0 ? translateUi('lastScanValue1TotaldeletedRecordSDeleted', { value1: formatWhen(last.at), totalDeleted }) : translateUi('noRecordHasPassedTheDeadlineInTheLastScanValue1', { value1: formatWhen(last.at) })) : translateUi('scanHasnTRunSinceTheServerStarted')}
      </p>
    </AdminSection>
  );
}

/** Operational view of the instance, read when the page opens or the administrator refreshes. */
export function SystemPage() {
  const { t: translateUi } = useTranslation('operations');
  const graceText = useGraceText();
  const { data: read, status, refresh, refreshing, refreshFailed } = useAdminSystem();
  const [preview, setPreview] = useState<SweepResult | null>(null);
  const [executed, setExecuted] = useState<SweepResult | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  async function runPreview() {
    setPreviewing(true);
    setPreviewError(null);
    try {
      setPreview((await sweepOrphans({ dryRun: true })).result);
    } catch (err) {
      setPreviewError(describeAdminError(err));
    } finally {
      setPreviewing(false);
    }
  }

  const title = <AdminPageTitle title={translateUi('system')} description={translateUi('theInstanceStatusNowConnectionsStorageAccountsServicesAndMaintenance')} />;
  if (!read) {
    return (
      <div className="flex flex-col gap-6">
        {title}
        <DetailStatusView status={status} missing={translateUi('systemSUnavailable')} failed={translateUi('couldNotLoadSystem')} backTo="/admin" backLabel={translateUi('back')} onRetry={refresh} skeleton={<AdminSectionsSkeleton />} />
      </div>
    );
  }

  const { info, at } = read;
  const { storage, connections, accounts, outbox } = info;
  const signupsPaused = accounts.newPerHourCap > 0 && accounts.newLastHour >= accounts.newPerHourCap;
  const scheduled = info.orphanSweep.last;
  const observed = new Date(at).toLocaleTimeString(currentLocale(), { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const number = new Intl.NumberFormat(currentLocale());
  const percentOf = (value: number, max: number) => new Intl.NumberFormat(currentLocale(), { style: 'percent', maximumFractionDigits: 0 }).format(value / max);

  return (
    <div className="flex flex-col gap-6">
      <AdminPageTitle
        title={translateUi('system')}
        description={translateUi('theInstanceStatusNowConnectionsStorageAccountsServicesAndMaintenance')}
        actions={(
          <>
            <span className="text-caption text-text-muted">{translateUi('lastReadingAtObserved', { observed })}</span>
            <Button type="button" variant="secondary" className="h-9" disabled={refreshing} onClick={() => void refresh()}>
              <RefreshIcon aria-hidden className={cn('size-4', refreshing && 'motion-safe:animate-spin')} />
              {refreshing ? 'Atualizando…' : 'Atualizar'}
            </Button>
          </>
        )}
      />
      {refreshFailed && <AdminNotice tone="warning">{translateUi('unableToUpdateTheValuesBelowAreFromReadingOfObserved', { observed })}</AdminNotice>}

      <div className="grid gap-4 @[850px]:grid-cols-2">
        <AdminSection title={translateUi('capacity')} description={translateUi('howMuchOfTheSetLimitsIsInUseNow')}>
          <div className="grid flex-1 grid-cols-2 place-items-center gap-4 py-2">
            {connections.max > 0
              ? <RadialGauge label={translateUi('liveConnections')} value={connections.live} max={connections.max}
                  valueText={`${percentOf(connections.live, connections.max)} em uso`}
                  caption={translateUi('value1OfValue2', { value1: number.format(connections.live), value2: number.format(connections.max) })} />
              : <UnboundedFigure label={translateUi('liveConnections')} value={number.format(connections.live)} note={translateUi('noLimitSet')} />}
            {accounts.newPerHourCap > 0
              ? <RadialGauge label={translateUi('registersPerHour')} value={accounts.newLastHour} max={accounts.newPerHourCap}
                  valueText={`${percentOf(accounts.newLastHour, accounts.newPerHourCap)} em uso`}
                  caption={translateUi('value1OfValue2', { value1: number.format(accounts.newLastHour), value2: number.format(accounts.newPerHourCap) })} />
              : <UnboundedFigure label={translateUi('registersPerHour')} value={number.format(accounts.newLastHour)} note={translateUi('noLimitSet')} />}
          </div>
        </AdminSection>

        <AdminSection title={translateUi('accountsBySituation')} description={translateUi('allAccountsOfTheCourtByTheSituationOfEach')}>
          <DonutChart label={translateUi('accountsBySituation')} totalLabel={translateUi('accounts')} emptyText={translateUi('noneYet')}
            segments={[
              { key: 'members', label: translateUi('active'), value: Math.max(0, accounts.total - accounts.suspended - accounts.activeAdmins), color: 'var(--color-chart-1)' },
              { key: 'admins', label: translateUi('activeAdministrators'), value: accounts.activeAdmins, color: 'var(--color-chart-3)' },
              { key: 'suspended', label: translateUi('suspended'), value: accounts.suspended, color: 'var(--color-state-critical)' },
            ]} />
        </AdminSection>
        <AdminSection id="state" title={translateUi('stateOfTheCourt')} description={translateUi('valuesReadNowWithoutHistoryThePanelDoesNotMeasureSeries')}>
          <AdminFields>
            <AdminFieldRow label={translateUi('liveConnections')}>{translateUi('liveFromMaxUntilPeraccountmaxOnAccountPeripmaxPerAddress', { live: connections.live, max: connections.max, perAccountMax: connections.perAccountMax, perIpMax: connections.perIpMax })}</AdminFieldRow>
            <AdminFieldRow label={translateUi('onlineAccounts')}>{connections.onlineAccounts}</AdminFieldRow>
            <AdminFieldRow label={translateUi('serverStartedOn')}>{new Date(info.startedAt).toLocaleString(currentLocale())}</AdminFieldRow>
            <AdminFieldRow label={translateUi('timeInTheAir')}>{formatUptime(info.uptimeSeconds ?? (at - Date.parse(info.startedAt)) / 1000)}</AdminFieldRow>
          </AdminFields>
        </AdminSection>

        <AdminSection id="storage" title={translateUi('storage')} description={translateUi('attachmentsOfTheWholeBody')}>
          <StorageMeter used={storage.usedBytes} max={storage.maxBytes} />
          <p className="text-label text-text-muted">{translateUi('filesAttachmentFileS', { files: storage.files })}</p>
        </AdminSection>

        <AdminSection id="accounts" title={translateUi('accountsAndCapacity')}>
          {signupsPaused && <AdminNotice tone="danger">{translateUi('pausingRecordsTheNewperhourcapNewAccountsAllowedPerHourHaveAlready', { newPerHourCap: accounts.newPerHourCap })}</AdminNotice>}
          <AdminFields>
            <AdminFieldRow label={translateUi('accounts2')}>{accounts.total}</AdminFieldRow>
            <AdminFieldRow label={translateUi('suspended')}>{accounts.suspended}</AdminFieldRow>
            <AdminFieldRow label={translateUi('activeAdministrators')}>{accounts.activeAdmins}</AdminFieldRow>
            <AdminFieldRow label={translateUi('newInTheLastHour')}>{translateUi('newlasthourOfNewperhourcapTimeLimit', { newLastHour: accounts.newLastHour, newPerHourCap: accounts.newPerHourCap })}</AdminFieldRow>
          </AdminFields>
        </AdminSection>

        <AdminSection id="services" title={translateUi('services')} description={translateUi('whatSSetUpAndWhatSDammedIsNotA')}>
          {outbox.failed > 0 && <AdminNotice tone="danger">{translateUi('thereAreEventsThatHaveExhaustedTheAttemptsToDeliver')}</AdminNotice>}
          <AdminFields>
            <AdminFieldRow label={translateUi('callsLivekit')}>{info.livekit.configured ? 'Configurado' : translateUi('notConfigured')}</AdminFieldRow>
            <AdminFieldRow label={translateUi('eventOutbox')}>{translateUi('pendingPendingFailedFailing', { pending: outbox.pending, failed: outbox.failed })}</AdminFieldRow>
            <AdminFieldRow label={translateUi('unreadNotifications')}>{info.notifications.unread} <span className="text-text-muted">{translateUi('aUseCountNotTroubleCount')}</span></AdminFieldRow>
          </AdminFields>
        </AdminSection>

        <RetentionSection retention={info.retention} />

        <AdminSection
          className="@[850px]:col-span-2"
          id="maintenance"
          title={translateUi('fileMaintainer')}
          description={info.orphanSweep.dryRunByDefault ? translateUi('filesOnDiskWithoutDatabaseRegistrationADeletionThatFailedIn', { value1: graceText(info.orphanSweep.graceMs) }) : translateUi('filesOnDiskWithoutDatabaseRegistrationADeletionThatFailedIn2', { value1: graceText(info.orphanSweep.graceMs) })}
        >
          <div className="flex flex-col divide-y divide-border-divider">
            <AdminActionRow title={translateUi('check')} description={translateUi('lookForOrphansWithoutErasingAnythingGoThroughTheDiskThen')}>
              <Button type="button" variant="secondary" disabled={previewing} onClick={() => void runPreview()}>{previewing ? 'Verificando…' : translateUi('checkOrphans')}</Button>
            </AdminActionRow>
            <AdminActionRow title={translateUi('reviewAndDelete')} description={translateUi('asksForAReasonAndDoesANewScanItCan')}>
              <Button type="button" variant="destructive" disabled={!preview || preview.orphanCount === 0 || previewing} onClick={() => setConfirmOpen(true)}>{translateUi('deleteOrphans')}</Button>
            </AdminActionRow>
          </div>
          {previewError && <p role="alert" className="text-label text-red-text">{previewError}</p>}
          {preview && <SweepCard title={translateUi('previewNoFilesWereDeleted')} result={preview} />}
          {executed && (
            <>
              <SweepCard title={translateUi('cleanupComplete')} result={executed} tone={executed.failed > 0 ? 'danger' : undefined} />
              {executed.failed > 0 && (
                <p role="alert" className="text-label text-red-text">
                  {translateUi('failedFileSCouldNotBeDeleted', { failed: executed.failed })} <AdminTextLink to={AUDIT_SWEEP_FAILURES}>{translateUi('viewAuditFailures')}</AdminTextLink>
                </p>
              )}
            </>
          )}
          {!preview && !executed && scheduled && <SweepCard title={scheduled.dryRun ? translateUi('lastScanReportOnly') : translateUi('lastScan')} result={scheduled} />}
        </AdminSection>
      </div>

      <ReasonDialog open={confirmOpen} onOpenChange={setConfirmOpen} title={translateUi('deleteOrphanedFiles')}
        description={translateUi('thePreviousValue1FoundValue2FileSValue3WhenConfirmingThe', { value1: preview ? formatWhen(preview.at) : '-', value2: preview?.orphanCount ?? 0, value3: formatFileSize(preview?.orphanBytes ?? 0) })}
        confirmLabel={translateUi('delete')} destructive
        onSubmit={async (reason) => {
          const { result } = await sweepOrphans({ dryRun: false, reason });
          // the preview described a disk that no longer exists; the result is kept through any refresh
          setExecuted(result);
          setPreview(null);
          void refresh();
        }} />
    </div>
  );
}
