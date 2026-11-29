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
import { LOCALE } from '@/shared/lib/locale';

/** What each table the retention sweep trims holds; a table without a name shows its key. */
const RETENTION_TABLE_LABEL: Partial<Record<string, string>> = {
  admin_audit_logs: 'Auditoria da instância',
  server_audit_logs: 'Auditoria dos servidores',
  data_repairs: 'Reparos de dados da migração',
  notifications_read: 'Notificações lidas',
  notifications_unread: 'Notificações não lidas',
  outbox_events: 'Fila de eventos entregues',
  external_api_usage: 'Uso de APIs externas',
};

const AUDIT_SWEEP_FAILURES = '/admin/audit?action=storage.orphan_delete';

function useGraceText() {
  return (graceMs: number | undefined): string => {
    if (!graceMs || graceMs <= 0) return 'só arquivos antigos o bastante são considerados (os recentes podem ser uploads em andamento)';
    const hours = graceMs / 3_600_000;
    return Number.isInteger(hours) ? plural(hours, `só arquivos com mais de ${hours} hora são considerados (os mais recentes podem ser uploads em andamento)`, `só arquivos com mais de ${hours} horas são considerados (os mais recentes podem ser uploads em andamento)`) : `só arquivos com mais de ${Math.round(graceMs / 60_000)} minutos são considerados (os mais recentes podem ser uploads em andamento)`;
  };
}

function StorageMeter({ used, max }: { used: number; max: number }) {
  if (!(max > 0)) return <p className="text-body text-text-secondary">{`${formatFileSize(used, LOCALE)} em uso. O limite de armazenamento não foi informado.`}</p>;
  const percent = Math.round((used / max) * 100);
  return (
    <div className="flex flex-col gap-3">
      <p className="text-body font-medium text-text-primary">{`${formatFileSize(used, LOCALE)} de ${formatFileSize(max, LOCALE)} (${percent}%)`}</p>
      <AdminCapacityBar value={used} max={max} label="Armazenamento da instância" valueText={`${percent}% do limite em uso`} />
    </div>
  );
}

function SweepCard({ title, result, tone }: { title: string; result: SweepResult; tone?: 'danger' }) {
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-border-divider bg-fill-subtle p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-body font-medium text-text-primary">{title}</p>
        <p className="text-caption text-text-muted">{`em ${formatWhen(result.at)}`}</p>
      </div>
      <p className="text-label text-text-secondary">
        {`${result.orphanCount} arquivo(s) órfão(s) (${formatFileSize(result.orphanBytes)}) entre ${result.scanned} no disco.`}
        {result.recent > 0 ? ` ${result.recent} recente(s) poupado(s) pela carência.` : ''}
        {result.missingFiles > 0 ? ` ${result.missingFiles} registro(s) no banco sem arquivo no disco (só relatado, nada é feito).` : ''}
      </p>
      {!result.dryRun && (
        <p className={tone === 'danger' ? 'text-label text-red-text' : 'text-label text-text-secondary'}>
          {`${result.deleted} apagado(s), ${result.failed} falha(s).`}
        </p>
      )}
    </div>
  );
}

function RetentionSection({ retention }: { retention: RetentionInfo }) {
  const last = retention.last;
  const lastByKey = new Map(last?.targets.map((target) => [target.key, target]));
  const totalDeleted = last?.targets.reduce((sum, target) => sum + target.deleted, 0) ?? 0;
  return (
    <AdminSection className="@[850px]:col-span-2" id="retention" title="Retenção de dados" description="Quanto tempo cada tipo de registro é mantido. A varredura diária apaga o que passou do prazo, em lotes; o prazo vem das variáveis *_RETENTION_DAYS do servidor.">
      <AdminFields>
        {retention.targets.map(({ key, days }) => {
          const result = lastByKey.get(key);
          return (
            <AdminFieldRow key={key} label={RETENTION_TABLE_LABEL[key] ?? key}>
              {days > 0 ? plural(days, `${days} dia`, `${days} dias`) : 'guardado para sempre'}
              {result && result.deleted > 0 && <span className="text-text-muted"> · {`${result.deleted} apagado(s)`}</span>}
              {result?.failed && <span className="text-red-text"> · falhou</span>}
            </AdminFieldRow>
          );
        })}
      </AdminFields>
      <p className="text-label text-text-muted">
        {last ? (totalDeleted > 0 ? `Última varredura ${formatWhen(last.at)}: ${totalDeleted} registro(s) apagado(s).` : `Nenhum registro passou do prazo na última varredura (${formatWhen(last.at)}).`) : 'A varredura ainda não rodou desde que o servidor iniciou.'}
      </p>
    </AdminSection>
  );
}

/** Operational view of the instance, read when the page opens or the administrator refreshes. */
export function SystemPage() {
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

  const title = <AdminPageTitle title="Sistema" description="O estado da instância agora: conexões, armazenamento, contas, serviços e manutenção." />;
  if (!read) {
    return (
      <div className="flex flex-col gap-6">
        {title}
        <DetailStatusView status={status} missing="Sistema indisponível." failed="Não foi possível carregar o sistema." backTo="/admin" backLabel="Voltar" onRetry={refresh} skeleton={<AdminSectionsSkeleton />} />
      </div>
    );
  }

  const { info, at } = read;
  const { storage, connections, accounts, outbox } = info;
  const signupsPaused = accounts.newPerHourCap > 0 && accounts.newLastHour >= accounts.newPerHourCap;
  const scheduled = info.orphanSweep.last;
  const observed = new Date(at).toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const number = new Intl.NumberFormat(LOCALE);
  const percentOf = (value: number, max: number) => new Intl.NumberFormat(LOCALE, { style: 'percent', maximumFractionDigits: 0 }).format(value / max);

  return (
    <div className="flex flex-col gap-6">
      <AdminPageTitle
        title="Sistema"
        description="O estado da instância agora: conexões, armazenamento, contas, serviços e manutenção."
        actions={(
          <>
            <span className="text-caption text-text-muted">{`Última leitura às ${observed}.`}</span>
            <Button type="button" variant="secondary" className="h-9" disabled={refreshing} onClick={() => void refresh()}>
              <RefreshIcon aria-hidden className={cn('size-4', refreshing && 'motion-safe:animate-spin')} />
              {refreshing ? 'Atualizando…' : 'Atualizar'}
            </Button>
          </>
        )}
      />
      {refreshFailed && <AdminNotice tone="warning">{`Não foi possível atualizar. Os valores abaixo são da leitura das ${observed}.`}</AdminNotice>}

      <div className="grid gap-4 @[850px]:grid-cols-2">
        <AdminSection title="Capacidade" description="O quanto dos limites configurados está em uso agora.">
          <div className="grid flex-1 grid-cols-2 place-items-center gap-4 py-2">
            {connections.max > 0
              ? <RadialGauge label="Conexões ao vivo" value={connections.live} max={connections.max}
                  valueText={`${percentOf(connections.live, connections.max)} em uso`}
                  caption={`${number.format(connections.live)} de ${number.format(connections.max)}`} />
              : <UnboundedFigure label="Conexões ao vivo" value={number.format(connections.live)} note="Sem limite configurado" />}
            {accounts.newPerHourCap > 0
              ? <RadialGauge label="Cadastros por hora" value={accounts.newLastHour} max={accounts.newPerHourCap}
                  valueText={`${percentOf(accounts.newLastHour, accounts.newPerHourCap)} em uso`}
                  caption={`${number.format(accounts.newLastHour)} de ${number.format(accounts.newPerHourCap)}`} />
              : <UnboundedFigure label="Cadastros por hora" value={number.format(accounts.newLastHour)} note="Sem limite configurado" />}
          </div>
        </AdminSection>

        <AdminSection title="Contas por situação" description="Todas as contas da instância, pela situação de cada uma.">
          <DonutChart label="Contas por situação" totalLabel="contas" emptyText="nenhuma ainda"
            segments={[
              { key: 'members', label: 'Ativas', value: Math.max(0, accounts.total - accounts.suspended - accounts.activeAdmins), color: 'var(--color-chart-1)' },
              { key: 'admins', label: 'Administradores ativos', value: accounts.activeAdmins, color: 'var(--color-chart-3)' },
              { key: 'suspended', label: 'Suspensas', value: accounts.suspended, color: 'var(--color-state-critical)' },
            ]} />
        </AdminSection>
        <AdminSection id="state" title="Estado da instância" description="Valores lidos agora, sem histórico: o painel não mede séries no tempo.">
          <AdminFields>
            <AdminFieldRow label="Conexões ao vivo">{`${connections.live} de ${connections.max} (até ${connections.perAccountMax} por conta, ${connections.perIpMax} por endereço)`}</AdminFieldRow>
            <AdminFieldRow label="Contas online">{connections.onlineAccounts}</AdminFieldRow>
            <AdminFieldRow label="Servidor iniciado em">{new Date(info.startedAt).toLocaleString(LOCALE)}</AdminFieldRow>
            <AdminFieldRow label="Tempo no ar">{formatUptime(info.uptimeSeconds ?? (at - Date.parse(info.startedAt)) / 1000)}</AdminFieldRow>
          </AdminFields>
        </AdminSection>

        <AdminSection id="storage" title="Armazenamento" description="Anexos de toda a instância.">
          <StorageMeter used={storage.usedBytes} max={storage.maxBytes} />
          <p className="text-label text-text-muted">{`${storage.files} arquivo(s) de anexos.`}</p>
        </AdminSection>

        <AdminSection id="accounts" title="Contas e capacidade">
          {signupsPaused && <AdminNotice tone="danger">{`Cadastros pausados: as ${accounts.newPerHourCap} novas contas permitidas por hora já foram criadas.`}</AdminNotice>}
          <AdminFields>
            <AdminFieldRow label="Contas">{accounts.total}</AdminFieldRow>
            <AdminFieldRow label="Suspensas">{accounts.suspended}</AdminFieldRow>
            <AdminFieldRow label="Administradores ativos">{accounts.activeAdmins}</AdminFieldRow>
            <AdminFieldRow label="Novas na última hora">{`${accounts.newLastHour} de ${accounts.newPerHourCap} (limite por hora)`}</AdminFieldRow>
          </AdminFields>
        </AdminSection>

        <AdminSection id="services" title="Serviços" description="O que está configurado e o que está represado. Não é um teste de saúde.">
          {outbox.failed > 0 && <AdminNotice tone="danger">Há eventos que esgotaram as tentativas de entrega.</AdminNotice>}
          <AdminFields>
            <AdminFieldRow label="Chamadas (LiveKit)">{info.livekit.configured ? 'Configurado' : 'Não configurado'}</AdminFieldRow>
            <AdminFieldRow label="Fila de eventos (outbox)">{`${outbox.pending} pendente(s), ${outbox.failed} com falha`}</AdminFieldRow>
            <AdminFieldRow label="Notificações não lidas">{info.notifications.unread} <span className="text-text-muted">(uma contagem de uso, não de problemas)</span></AdminFieldRow>
          </AdminFields>
        </AdminSection>

        <RetentionSection retention={info.retention} />

        <AdminSection
          className="@[850px]:col-span-2"
          id="maintenance"
          title="Manutenção de arquivos"
          description={info.orphanSweep.dryRunByDefault ? `Arquivos no disco sem registro no banco (uma exclusão que falhou no meio, por exemplo); ${graceText(info.orphanSweep.graceMs)}. A varredura diária só relata.` : `Arquivos no disco sem registro no banco (uma exclusão que falhou no meio, por exemplo); ${graceText(info.orphanSweep.graceMs)}. A varredura diária só relata e também apaga.`}
        >
          <div className="flex flex-col divide-y divide-border-divider">
            <AdminActionRow title="Verificar" description="Procura os órfãos sem apagar nada. Percorre o disco, então rode só quando precisar.">
              <Button type="button" variant="secondary" disabled={previewing} onClick={() => void runPreview()}>{previewing ? 'Verificando…' : 'Verificar órfãos'}</Button>
            </AdminActionRow>
            <AdminActionRow title="2. Revisar e apagar" description="Pede um motivo e faz uma nova varredura: pode apagar um conjunto diferente do da prévia.">
              <Button type="button" variant="destructive" disabled={!preview || preview.orphanCount === 0 || previewing} onClick={() => setConfirmOpen(true)}>Apagar órfãos</Button>
            </AdminActionRow>
          </div>
          {previewError && <p role="alert" className="text-label text-red-text">{previewError}</p>}
          {preview && <SweepCard title="Prévia: nada foi apagado" result={preview} />}
          {executed && (
            <>
              <SweepCard title="Coleta executada" result={executed} tone={executed.failed > 0 ? 'danger' : undefined} />
              {executed.failed > 0 && (
                <p role="alert" className="text-label text-red-text">
                  {`${executed.failed} arquivo(s) não puderam ser apagados.`} <AdminTextLink to={AUDIT_SWEEP_FAILURES}>Ver as falhas na auditoria</AdminTextLink>
                </p>
              )}
            </>
          )}
          {!preview && !executed && scheduled && <SweepCard title={scheduled.dryRun ? 'Última varredura (só relato)' : 'Última varredura'} result={scheduled} />}
        </AdminSection>
      </div>

      <ReasonDialog open={confirmOpen} onOpenChange={setConfirmOpen} title="Apagar arquivos órfãos"
        description={`A prévia de ${preview ? formatWhen(preview.at) : '-'} achou ${preview?.orphanCount ?? 0} arquivo(s) (${formatFileSize(preview?.orphanBytes ?? 0)}). Ao confirmar, o servidor faz uma nova varredura e apaga o que encontrar. Não há como desfazer.`}
        confirmLabel="Apagar" destructive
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
