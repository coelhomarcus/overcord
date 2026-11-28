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
// a command, not prose: the same in every LOCALE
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
  const failed = row.result === 'failed';
  const error = typeof row.detail.error === 'string' ? row.detail.error : null;
  return (
    <li className="flex flex-col gap-1 py-3.5 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <p className="text-body font-medium text-text-primary">{row.actorLabel || '-'}</p>
        <p className="text-caption text-text-muted">{formatWhen(row.at)}</p>
      </div>
      {row.reason && <p className="text-label text-text-secondary">{row.reason}</p>}
      {failed && <p className="text-label text-red-text">{error ? `Falhou: ${error}` : 'Falhou'}</p>}
    </li>
  );
}

/** A full backup of the instance, downloaded in the browser. The ZIP is built while it downloads and never
 * stored (server: modules/backups); this page shows what it will hold and asks for the reason the audit
 * log records, then the admin's password and an emailed code. */
export function BackupPage() {
  const { data: info, status, refresh, refreshFailed, reload } = useAdminDetail('backup', () => fetchBackupInfo());
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [started, setStarted] = useState(false);

  const title = <AdminPageTitle title="Backup" description="Baixe uma cópia completa da instância: o banco de dados e todos os arquivos, num único .zip." />;
  if (!info) {
    return (
      <div className="flex flex-col gap-6">
        {title}
        <DetailStatusView status={status} missing="Sistema indisponível." failed="Não foi possível carregar o sistema." backTo="/admin/system" backLabel="Voltar" onRetry={reload} skeleton={<AdminSectionsSkeleton />} />
      </div>
    );
  }

  const { estimate } = info;
  const canDownload = info.available && !info.running;

  return (
    <div className="flex flex-col gap-6">
      {title}
      {refreshFailed && <AdminNotice tone="warning">Ação concluída, mas não foi possível atualizar os dados. O que você vê pode estar desatualizado.</AdminNotice>}

      <div className="grid gap-4 @[840px]:grid-cols-2">
        <AdminSection id="download" title="Baixar backup" description="Um único .zip com o banco de dados e todos os arquivos, gerado enquanto baixa. Nada fica guardado no servidor.">
          {!info.available && <AdminNotice tone="danger">O servidor não tem o pg_dump instalado, então não é possível gerar o backup. Veja "Backups" no guia de deploy.</AdminNotice>}
          {info.running && <AdminNotice tone="warning">{`${info.running.by} está baixando um backup desde ${formatWhen(info.running.startedAt)}. Só um backup roda por vez.`}</AdminNotice>}
          {started && <AdminNotice>O download começou no seu navegador. Ele continua mesmo se você sair desta página.</AdminNotice>}
          <AdminFields>
            <AdminFieldRow label="Banco de dados">{`até ${formatFileSize(estimate.databaseBytes)}`}</AdminFieldRow>
            <AdminFieldRow label="Arquivos">{plural(estimate.files, `${estimate.files} arquivo, ${formatFileSize(estimate.uploadsBytes)}`, `${estimate.files} arquivos, ${formatFileSize(estimate.uploadsBytes)}`)}</AdminFieldRow>
            <AdminFieldRow label="Tamanho estimado">{`cerca de ${formatFileSize(estimate.databaseBytes + estimate.uploadsBytes)}`}</AdminFieldRow>
          </AdminFields>
          <AdminActionRow title="Backup completo" description="Pede um motivo, fica registrado na auditoria e baixa pelo navegador. Pode levar vários minutos, e o navegador não mostra o tamanho total enquanto baixa.">
            <Button type="button" disabled={!canDownload} onClick={() => setConfirmOpen(true)}>Baixar backup</Button>
          </AdminActionRow>
        </AdminSection>

        <AdminSection id="contents" title="O que contém" description="Tudo o que é preciso para recriar a instância, menos os segredos de configuração.">
          <ul className="flex flex-col gap-2 text-body text-text-secondary">
            <li><code className="font-mono text-label text-text-primary">database.dump</code>: o banco de dados PostgreSQL inteiro (pg_dump).</li>
            <li><code className="font-mono text-label text-text-primary">uploads/</code>: todos os arquivos guardados: anexos, avatares, emojis, figurinhas e sons.</li>
            <li><code className="font-mono text-label text-text-primary">manifest.json</code>: contagens e checksums que a restauração confere.</li>
          </ul>
          <p className="text-label text-text-muted">Não inclui o .env (credenciais do banco, chaves do LiveKit e do Web Push), uploads em andamento nem as cópias de dados pedidas pelas pessoas. Guarde o .env num cofre de segredos.</p>
          <AdminNotice tone="warning">O backup contém hashes de senha, sessões e todas as mensagens. Trate-o como o próprio banco de dados.</AdminNotice>
        </AdminSection>

        <AdminSection id="restore" title="Como restaurar" description="Com o app parado, apontando para um banco de dados vazio e uma pasta de uploads vazia, rode no servidor:">
          <pre className="overflow-x-auto rounded-lg border border-border-divider bg-fill-subtle px-4 py-3 font-mono text-label text-text-primary">{RESTORE_COMMAND}</pre>
          <p className="text-label text-text-muted">A primeira execução só mostra o que faria; o --confirm repete o nome do banco. Os detalhes estão em "Backups" no guia de deploy.</p>
        </AdminSection>

        <AdminSection id="recent" title="Downloads recentes" description="Cada download entra na auditoria quando começa. Um que falha ou é cancelado ganha uma segunda linha, marcada como falha.">
          {info.recent.length === 0
            ? <p className="text-body text-text-secondary">Nenhum backup baixado ainda.</p>
            : <ul className="flex flex-col divide-y divide-border-divider">{info.recent.map((row) => <RecentDownload key={row.id} row={row} />)}</ul>}
          <AdminTextLink to={AUDIT_BACKUPS} className="self-start text-label">Ver na auditoria</AdminTextLink>
        </AdminSection>
      </div>

      <ReasonDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Baixar backup completo"
        description="O arquivo terá hashes de senha, sessões e todas as mensagens da instância. Guarde-o como o próprio banco de dados e criptografe-o ao tirá-lo desta máquina. Para baixar, confirme com sua senha e um código enviado ao seu e-mail."
        confirmLabel="Baixar"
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
