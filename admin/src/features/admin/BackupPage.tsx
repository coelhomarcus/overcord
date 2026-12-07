import { useTranslation } from 'react-i18next';
import { useState } from 'react';
import { Button } from '@/shared/ui/primitives/button';
import { formatFileSize } from '@/shared/lib/formatBytes';
import { AdminNotice } from './AdminNotice';
import { fetchBackupInfo, requestBackupCode, requestBackupDownload, type AuditRow } from './adminApi';
import { AdminActionRow, AdminFieldRow, AdminFields, AdminPageTitle, AdminSection } from './AdminSection';
import { AdminSectionsSkeleton } from './AdminSkeletons';
import { formatWhen } from './adminFormat';
import { AdminTextLink, DetailStatusView } from './adminUi';
import { ReasonDialog } from './ReasonDialog';
import { useAdminDetail } from './useAdminDetail';
import { plural } from '@/shared/lib/plural';

const AUDIT_BACKUPS = '/admin/audit?action=system.backup_download';
// a command, not prose: the same in every language
const RESTORE_COMMAND = 'bun --no-env-file server/dist/scripts/restore.js <backup>.zip --confirm <database>';
// long enough for the download to have claimed its link and written its audit line
const REFRESH_AFTER_START_MS = 2_000;

/** Hands the browser the one-time link. `download` keeps the page where it is even if the server answers with
 * an error instead of the ZIP: the browser lists a failed download rather than navigating to it. */
function startBrowserDownload(url: string): void {
  const link = document.createElement('a');
  link.href = url;
  link.download = '';
  link.rel = 'noopener';
  document.body.append(link);
  link.click();
  link.remove();
}

function RecentDownload({ row }: { row: AuditRow }) {
  const { t: translateUi } = useTranslation('operations');
  const failed = row.result === 'failed';
  const error = typeof row.detail.error === 'string' ? row.detail.error : null;
  return (
    <li className="flex flex-col gap-1 py-3.5 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <p className="text-body font-medium text-text-primary">{row.actorLabel || '-'}</p>
        <p className="text-caption text-text-muted">{formatWhen(row.at)}</p>
      </div>
      {row.reason && <p className="text-label text-text-secondary">{row.reason}</p>}
      {failed && <p className="text-label text-red-text">{error ? translateUi('failedError', { error }) : translateUi('failed')}</p>}
    </li>
  );
}

/** A full backup of the instance, downloaded in the browser. The ZIP is built while it downloads and never
 * stored (server: modules/backups); this page shows what it will hold and asks for the reason the audit
 * log records, then the admin's password and an emailed code. */
export function BackupPage() {
  const { t: translateUi } = useTranslation('operations');
  const { data: info, status, refresh, refreshFailed, reload } = useAdminDetail('backup', () => fetchBackupInfo());
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [started, setStarted] = useState(false);

  const title = <AdminPageTitle title="Backup" description={translateUi('downloadAFullCopyOfTheInstanceTheDatabaseAndAll')} />;
  if (!info) {
    return (
      <div className="flex flex-col gap-6">
        {title}
        <DetailStatusView status={status} missing={translateUi('systemSUnavailable')} failed={translateUi('couldNotLoadSystem')} backTo="/admin/system" backLabel={translateUi('back')} onRetry={reload} skeleton={<AdminSectionsSkeleton />} />
      </div>
    );
  }

  const { estimate } = info;
  const canDownload = info.available && !info.running;

  return (
    <div className="flex flex-col gap-6">
      {title}
      {refreshFailed && <AdminNotice tone="warning">{translateUi('actionCompletedButCouldNotUpdateDataWhatYouSeeMay')}</AdminNotice>}

      <div className="grid gap-4 @[840px]:grid-cols-2">
        <AdminSection id="download" title={translateUi('downloadBackup')} description={translateUi('aSingleZipWithTheDatabaseAndAllTheFilesGenerated')}>
          {!info.available && <AdminNotice tone="danger">{translateUi('theServerDoesNotHavePgDumpInstalledSoItIs')}</AdminNotice>}
          {info.running && <AdminNotice tone="warning">{translateUi('byIsDownloadingABackupSinceValue2OnlyOneBackupRuns', { by: info.running.by, value2: formatWhen(info.running.startedAt) })}</AdminNotice>}
          {started && <AdminNotice>{translateUi('theDownloadStartedInYourBrowserItContinuesEvenIfYou')}</AdminNotice>}
          <AdminFields>
            <AdminFieldRow label={translateUi('database')}>{translateUi('upToValue1', { value1: formatFileSize(estimate.databaseBytes) })}</AdminFieldRow>
            <AdminFieldRow label={translateUi('files')}>{plural(estimate.files, translateUi('filesArchiveValue2', { files: estimate.files, value2: formatFileSize(estimate.uploadsBytes) }), translateUi('filesFilesValue2', { files: estimate.files, value2: formatFileSize(estimate.uploadsBytes) }))}</AdminFieldRow>
            <AdminFieldRow label={translateUi('estimatedSize')}>{`cerca de ${formatFileSize(estimate.databaseBytes + estimate.uploadsBytes)}`}</AdminFieldRow>
          </AdminFields>
          <AdminActionRow title={translateUi('fullBackup')} description={translateUi('asksForAReasonIsRegisteredInTheAuditAndDownloads')}>
            <Button type="button" disabled={!canDownload} onClick={() => setConfirmOpen(true)}>{translateUi('downloadBackup')}</Button>
          </AdminActionRow>
        </AdminSection>

        <AdminSection id="contents" title={translateUi('whatItContains')} description={translateUi('allItTakesToRecreateTheInstanceExceptTheConfigurationSecrets')}>
          <ul className="flex flex-col gap-2 text-body text-text-secondary">
            <li><code className="font-mono text-label text-text-primary">database.dump</code>{translateUi('theEntirePostgresqlDatabasePgDump')}</li>
            <li><code className="font-mono text-label text-text-primary">uploads/</code>{translateUi('allFilesSavedAttachmentsAvatarsEmojisFigurinesAndSounds')}</li>
            <li><code className="font-mono text-label text-text-primary">manifest.json</code>{translateUi('countsAndChecksumsThatTheRestorationConfers')}</li>
          </ul>
          <p className="text-label text-text-muted">{translateUi('itDoesNotIncludeEnvBankCredentialsLivekitAndWebPush')}</p>
          <AdminNotice tone="warning">{translateUi('theBackupContainsPasswordHashesSessionsAndAllMessagesTreatIt')}</AdminNotice>
        </AdminSection>

        <AdminSection id="restore" title={translateUi('howToRestore')} description={translateUi('withTheAppStoppedPointingToAnEmptyDatabaseAndAn')}>
          <pre className="overflow-x-auto rounded-lg border border-border-divider bg-fill-subtle px-4 py-3 font-mono text-label text-text-primary">{RESTORE_COMMAND}</pre>
          <p className="text-label text-text-muted">{translateUi('theFirstExecutionOnlyShowsWhatYouWouldDoConfirmRepeats')}</p>
        </AdminSection>

        <AdminSection id="recent" title={translateUi('recentDownloads')} description={translateUi('eachDownloadEntersTheAuditWhenItStartsOneThatFails')}>
          {info.recent.length === 0
            ? <p className="text-body text-text-secondary">{translateUi('noBackupDownloadedYet')}</p>
            : <ul className="flex flex-col divide-y divide-border-divider">{info.recent.map((row) => <RecentDownload key={row.id} row={row} />)}</ul>}
          <AdminTextLink to={AUDIT_BACKUPS} className="self-start text-label">{translateUi('seeInAudit')}</AdminTextLink>
        </AdminSection>
      </div>

      <ReasonDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={translateUi('downloadFullBackup')}
        description={translateUi('theFileWillHavePasswordHashesSessionsAndAllMessagesFrom')}
        confirmLabel={translateUi('download')}
        verification={{
          requestCode: requestBackupCode,
          onConfirm: async (reason, code) => {
            const { url } = await requestBackupDownload(reason, code);
            startBrowserDownload(url);
            setStarted(true);
            setTimeout(() => { void refresh(); }, REFRESH_AFTER_START_MS);
          },
        }}
      />
    </div>
  );
}
