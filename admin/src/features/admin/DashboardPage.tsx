import { useId, type CSSProperties, type ReactNode } from 'react';
import { categoryLabel } from '@/features/reports/reportCategories';
import { AppLink } from '@/shared/ui/app-link';
import { Button, buttonVariants } from '@/shared/ui/primitives/button';
import { Skeleton, SkeletonGroup } from '@/shared/ui/primitives/skeleton';
import { ArrowRightIcon, CallIcon, CaretRightIcon, CheckCircleIcon, PulseIcon, RefreshIcon, SquaresFourIcon, UsersIcon, WarningIcon, type IconComponent } from '@/shared/ui/icons';
import { cn } from '@/shared/lib/utils';
import { formatFileSize } from '@/shared/lib/formatBytes';
import { AdminNotice } from './AdminNotice';
import { DonutChart, RadialGauge, Sparkline, TimeSeriesChart, UnboundedFigure } from './AdminCharts';
import { DailyPeaks } from './DailyPeaks';
import { AdminPageTitle, AdminSection } from './AdminSection';
import { AuditList } from './adminUi';
import { AuditListSkeleton } from './AdminSkeletons';
import { fetchAdminReports, fetchAudit, type AdminInsights, type AdminReportRow, type Page, type SystemInfo } from './adminApi';
import { STATUS_LABEL, chartDay, formatWhenShort } from './adminFormat';
import { useAdminDetail } from './useAdminDetail';
import { useAdminCallMetrics, useAdminInsights, useAdminSystem } from './adminResources';
import { plural } from '@/shared/lib/plural';
import { LOCALE } from '@/shared/lib/locale';

const readAudit = () => fetchAudit({}, null);
const readReports = () => fetchAdminReports({ status: 'open' }, null);

const REPORT_COLORS = {
  open: 'var(--color-state-warning)',
  reviewing: 'var(--color-chart-1)',
  resolved: 'var(--color-state-good)',
  dismissed: 'var(--color-surface-500)',
} as const;

/** A headline number with the colour of its area, what it is out of, and its trend when there is one. */
function StatCard({ icon: Icon, color, label, value, detail, to, trend, meter }: {
  icon: IconComponent;
  color: string;
  label: string;
  value?: string;
  detail?: ReactNode;
  to: string;
  trend?: number[];
  meter?: number;
}) {
  return (
    <AppLink to={to} style={{ '--tile-color': color } as CSSProperties}
      className="admin-panel group @container relative flex min-w-0 flex-col gap-3 overflow-hidden p-3.5 focus-ring transition-colors hover:border-border-strong @[640px]:gap-4 @[640px]:p-5">
      <span aria-hidden className="pointer-events-none absolute -top-16 -right-16 size-40 rounded-full opacity-[0.07] blur-2xl" style={{ background: color }} />
      <div className="flex items-center justify-between gap-2">
        <span className="admin-icon-tile size-8 @[15rem]:size-9"><Icon size={18} aria-hidden /></span>
        <CaretRightIcon size={16} aria-hidden className="text-text-faint transition-transform group-hover:translate-x-0.5 group-hover:text-text-primary" />
      </div>
      <div className="flex min-w-0 flex-col gap-2 @[15rem]:flex-row @[15rem]:items-end @[15rem]:justify-between @[15rem]:gap-3">
        <div className="min-w-0">
          <p className="text-caption font-medium text-text-muted @[15rem]:text-label">{label}</p>
          <div className="mt-1 text-[clamp(1.5rem,1.2rem+1vw,2rem)] leading-tight font-bold tracking-tight wrap-anywhere text-text-strong tabular-nums">
            {value ?? <Skeleton className="my-1.5 h-6 w-16" />}
          </div>
          {detail
            ? <p className="mt-1 text-caption wrap-anywhere text-text-muted">{detail}</p>
            : value === undefined && <Skeleton shape="text" className="mt-2 h-2.5 w-24" />}
        </div>
        {trend && <Sparkline values={trend} color={color} className="w-full flex-none @[15rem]:w-24 @[20rem]:w-28" />}
      </div>
      {meter !== undefined && (
        <div aria-hidden className="h-1.5 overflow-hidden rounded-full bg-fill-hover">
          <div className="h-full rounded-full" style={{ width: `${Math.min(100, Math.max(0, meter * 100))}%`, background: color }} />
        </div>
      )}
    </AppLink>
  );
}

function PanelLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <AppLink to={to} className={buttonVariants({ variant: 'ghost', size: 'sm', className: 'h-7 gap-1.5 px-2 text-text-secondary [&_svg]:size-3.5' })}>
      {children}<ArrowRightIcon size={14} aria-hidden />
    </AppLink>
  );
}

function Unavailable({ children }: { children: ReactNode }) {
  return <p className="my-auto py-6 text-center text-label text-text-muted">{children}</p>;
}

function ChartSkeleton() {
  return <Skeleton className="h-47 w-full rounded-lg" />;
}

function Headline({ system, insights, callMetrics }: {
  system?: SystemInfo;
  insights?: AdminInsights;
  callMetrics: ReturnType<typeof useAdminCallMetrics>;
}) {
  const number = new Intl.NumberFormat(LOCALE);
  const percent = new Intl.NumberFormat(LOCALE, { style: 'percent', maximumFractionDigits: 1 });
  const current = callMetrics.data?.info.current;
  const accounts = system?.accounts;
  const online = current?.onlineAccounts ?? system?.connections.onlineAccounts;
  const newAccounts = insights?.days.reduce((sum, day) => sum + day.accounts, 0);
  const newServers = insights?.days.reduce((sum, day) => sum + day.servers, 0);

  return (
    <div className="grid grid-cols-2 gap-3 @[1100px]:grid-cols-4 @[760px]:gap-4">
      <StatCard icon={UsersIcon} color="var(--color-chart-1)" label="Total de contas" to="/admin/users"
        value={accounts && number.format(accounts.total)}
        detail={newAccounts !== undefined
          ? `+${number.format(newAccounts)} nos últimos 30 dias`
          : accounts && plural(accounts.newLastHour, `${number.format(accounts.newLastHour)} nova na última hora`, `${number.format(accounts.newLastHour)} novas na última hora`)}
        trend={insights?.days.map((day) => day.accounts)} />
      <StatCard icon={PulseIcon} color="var(--color-chart-3)" label="Online agora" to="/admin/system"
        value={online === undefined ? undefined : number.format(online)}
        detail={accounts && online !== undefined && accounts.total > 0 && `${percent.format(online / accounts.total)} das contas`}
        meter={accounts && online !== undefined && accounts.total > 0 ? online / accounts.total : undefined} />
      <StatCard icon={CallIcon} color="var(--color-violet)" label="Chamadas ativas" to="/admin/call-metrics"
        value={current && number.format(current.calls)}
        detail={current && [
          plural(current.accountsInCall, `${number.format(current.accountsInCall)} conta em chamada`, `${number.format(current.accountsInCall)} contas em chamada`),
          current.screens && plural(current.screens.count, `${number.format(current.screens.count)} tela`, `${number.format(current.screens.count)} telas`),
        ].filter(Boolean).join(' · ')} />
      <StatCard icon={SquaresFourIcon} color="var(--color-chart-2)" label="Servidores" to="/admin/servers"
        value={insights && number.format(insights.servers.total)}
        detail={newServers !== undefined && `+${number.format(newServers)} nos últimos 30 dias`}
        trend={insights?.days.map((day) => day.servers)} />
    </div>
  );
}

function SignupsChart({ insights, status }: { insights?: AdminInsights; status: ReturnType<typeof useAdminInsights>['status'] }) {
  const number = new Intl.NumberFormat(LOCALE);
  const total = insights?.days.reduce((sum, day) => sum + day.accounts, 0);
  return (
    <AdminSection title="Novas contas por dia"
      description={insights && `Últimos 30 dias, no fuso ${insights.timeZone}.`}
      actions={total !== undefined && (
        <div className="text-right">
          <p className="text-caption text-text-muted">Em 30 dias</p>
          <p className="text-title font-semibold text-text-strong tabular-nums">{number.format(total)}</p>
        </div>
      )}>
      {insights
        ? <TimeSeriesChart kind="bar" label="Novas contas por dia" emptyText="Sem dados"
            points={insights.days.map((day) => ({ key: day.day, value: day.accounts, ...chartDay(day.day) }))}
            formatValue={(value) => plural(value, `${number.format(value)} conta nova`, `${number.format(value)} contas novas`)} />
        : status === 'loading' ? <ChartSkeleton /> : <Unavailable>Os gráficos de crescimento não estão disponíveis neste servidor.</Unavailable>}
    </AdminSection>
  );
}

function CapacityPanel({ info }: { info?: SystemInfo }) {
  const number = new Intl.NumberFormat(LOCALE);
  const percent = (value: number, max: number) => new Intl.NumberFormat(LOCALE, { style: 'percent', maximumFractionDigits: 0 }).format(value / max);
  const { connections, storage } = info ?? {};
  return (
    <AdminSection title="Capacidade" actions={<PanelLink to="/admin/system">Ver sistema</PanelLink>}>
      {connections && storage ? (
        <div className="grid flex-1 grid-cols-2 place-items-center gap-4 py-2">
          {connections.max > 0
            ? <RadialGauge label="Conexões ao vivo" value={connections.live} max={connections.max}
                valueText={`${percent(connections.live, connections.max)} em uso`}
                caption={`${number.format(connections.live)} de ${number.format(connections.max)}`} />
            : <UnboundedFigure label="Conexões ao vivo" value={number.format(connections.live)} note="Sem limite configurado" />}
          {storage.maxBytes > 0
            ? <RadialGauge label="Armazenamento" value={storage.usedBytes} max={storage.maxBytes}
                valueText={`${percent(storage.usedBytes, storage.maxBytes)} em uso`}
                caption={`${formatFileSize(storage.usedBytes, LOCALE)} de ${formatFileSize(storage.maxBytes, LOCALE)}`} />
            : <UnboundedFigure label="Armazenamento" value={formatFileSize(storage.usedBytes, LOCALE)} note="Sem limite configurado" />}
        </div>
      ) : <div className="grid grid-cols-2 place-items-center gap-4 py-4"><Skeleton shape="circle" className="size-24" /><Skeleton shape="circle" className="size-24" /></div>}
    </AdminSection>
  );
}

function ReportsPanel({ insights, reports }: { insights?: AdminInsights; reports: ReturnType<typeof useAdminDetail<Page<AdminReportRow>>> }) {
  const openReportsId = useId();
  return (
    <AdminSection title="Denúncias" actions={<PanelLink to="/admin/reports">Ver fila</PanelLink>}>
      {insights && (
        <DonutChart label="Denúncias" totalLabel="no total" emptyText="nenhuma ainda"
          segments={(['open', 'reviewing', 'resolved', 'dismissed'] as const).map((status) => ({
            key: status, label: STATUS_LABEL[status]!, value: insights.reports[status], color: REPORT_COLORS[status],
          }))} />
      )}
      {/* the queue itself, a region of its own under the chart */}
      <section aria-labelledby={openReportsId} className={cn(insights && 'border-t border-border-divider pt-4')}>
        <h3 id={openReportsId} className="mb-1 text-caption font-semibold tracking-[0.04em] text-text-muted uppercase">Denúncias abertas</h3>
        {reports.status === 'ready' && reports.data
          ? <ReportPreview reports={reports.data.items} />
          : reports.status === 'loading'
            ? <SkeletonGroup label="Carregando…"><AuditListSkeleton rows={2} /></SkeletonGroup>
            : <p className="text-label text-text-muted">Não foi possível carregar.</p>}
      </section>
    </AdminSection>
  );
}

function ReportPreview({ reports }: { reports: AdminReportRow[] }) {
  if (!reports.length) {
    return (
      <p className="flex items-center gap-2 py-2 text-label text-text-muted">
        <CheckCircleIcon size={16} aria-hidden className="text-green" />Nenhuma denúncia aberta.
      </p>
    );
  }
  return (
    <ul className="divide-y divide-border-divider">
      {reports.slice(0, 3).map((report) => (
        <li key={report.id}>
          <AppLink to={`/admin/reports/${encodeURIComponent(report.id)}`} className="group -mx-2 flex items-center gap-3 rounded-md px-2 py-2.5 focus-ring transition-colors hover:bg-fill-subtle">
            <span aria-hidden className="size-2 flex-none rounded-full bg-state-warning" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-label font-semibold text-text-primary group-hover:text-accent-text">{report.targetLabel || report.targetId}</span>
              <span className="block text-caption text-text-muted">{categoryLabel(report.category)} · <time dateTime={report.createdAt}>{formatWhenShort(report.createdAt)}</time></span>
            </span>
            <CaretRightIcon size={16} aria-hidden className="shrink-0 text-text-muted" />
          </AppLink>
        </li>
      ))}
    </ul>
  );
}

/** `ok` false is a problem to look at; `neutral` rows are counts, not health. */
function HealthRow({ ok, neutral, label, value }: { ok?: boolean; neutral?: boolean; label: string; value: string }) {
  const Icon = ok ? CheckCircleIcon : WarningIcon;
  return (
    <div className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
      {neutral
        ? <span aria-hidden className="grid size-4.5 flex-none place-items-center"><span className="size-2 rounded-full bg-text-faint" /></span>
        : <Icon size={18} weight="fill" aria-hidden className={cn('flex-none', ok ? 'text-green' : 'text-yellow')} />}
      <dt className="min-w-0 flex-1 text-label font-medium text-text-primary">{label}</dt>
      <dd className="text-label text-text-muted tabular-nums">{value}</dd>
    </div>
  );
}

function ServiceSummary({ info, insights }: { info: SystemInfo; insights?: AdminInsights }) {
  const number = new Intl.NumberFormat(LOCALE);
  const { accounts } = info;
  const signupsPaused = accounts.newPerHourCap > 0 && accounts.newLastHour >= accounts.newPerHourCap;
  return (
    <dl className="flex flex-col divide-y divide-border-divider">
      <HealthRow ok={info.livekit.configured} label="Chamadas (LiveKit)" value={info.livekit.configured ? 'Configurado' : 'Não configurado'} />
      <HealthRow ok={info.outbox.failed === 0} label="Fila de eventos (outbox)"
        value={`${number.format(info.outbox.pending)} pendente(s), ${number.format(info.outbox.failed)} com falha`} />
      <HealthRow ok={!signupsPaused} label="Novas na última hora"
        value={accounts.newPerHourCap > 0 ? `${number.format(accounts.newLastHour)} de ${number.format(accounts.newPerHourCap)}` : number.format(accounts.newLastHour)} />
      <HealthRow neutral label="Contas suspensas" value={number.format(accounts.suspended)} />
      {insights && <HealthRow neutral label="Servidores suspensos" value={number.format(insights.servers.suspended)} />}
      <HealthRow ok={accounts.activeAdmins > 0} label="Administradores ativos" value={number.format(accounts.activeAdmins)} />
    </dl>
  );
}

export function DashboardPage() {
  const system = useAdminSystem();
  const callMetrics = useAdminCallMetrics();
  const insights = useAdminInsights();
  const audit = useAdminDetail('overview-audit', readAudit);
  const reports = useAdminDetail('overview-reports', readReports);
  const loading = system.status === 'loading' || audit.status === 'loading' || reports.status === 'loading';
  const refreshing = system.refreshing || insights.refreshing || audit.refreshing || reports.refreshing;
  const systemFailed = system.status === 'error' || system.status === 'missing';
  const activityUnavailable = audit.status === 'error' || audit.status === 'missing' || reports.status === 'error' || reports.status === 'missing';
  const stale = system.refreshFailed || insights.refreshFailed || audit.refreshFailed || reports.refreshFailed;
  const insightData = insights.data?.info;

  function refresh() {
    void system.refresh();
    void callMetrics.refresh();
    void insights.refresh();
    if (audit.status === 'ready') void audit.refresh();
    else audit.reload();
    if (reports.status === 'ready') void reports.refresh();
    else reports.reload();
  }

  return (
    <>
      <AdminPageTitle
        title="Visão geral"
        description="Saúde, crescimento e atividade da instância em tempo real."
        actions={(
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            {system.data && (
              <span className="inline-flex items-center gap-2 text-caption text-text-muted">
                <span aria-hidden className="relative flex size-2">
                  <span className="absolute inset-0 rounded-full bg-green opacity-60 motion-safe:animate-ping" />
                  <span className="relative size-2 rounded-full bg-green" />
                </span>
                {`Última leitura às ${new Date(system.data.at).toLocaleTimeString(LOCALE)}.`}
              </span>
            )}
            <Button type="button" variant="secondary" className="h-9" disabled={loading || refreshing} onClick={refresh}>
              <RefreshIcon aria-hidden className={cn('size-4', refreshing && 'motion-safe:animate-spin')} />
              {refreshing ? 'Atualizando…' : 'Atualizar'}
            </Button>
          </div>
        )}
      />
      {(systemFailed || activityUnavailable || stale) && (
        <AdminNotice tone="warning">
          {systemFailed ? 'Não foi possível carregar as métricas da instância.' : activityUnavailable ? 'Não foi possível carregar toda a atividade recente.' : 'Não foi possível atualizar todos os dados. Alguns valores podem estar desatualizados.'}
        </AdminNotice>
      )}
      {system.status === 'loading'
        ? <SkeletonGroup label="Carregando…"><Headline callMetrics={callMetrics} /></SkeletonGroup>
        : <Headline system={system.data?.info} insights={insightData} callMetrics={callMetrics} />}

      <div className="grid gap-4 @[960px]:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <SignupsChart insights={insightData} status={insights.status} />
        {!systemFailed && <CapacityPanel info={system.data?.info} />}
      </div>

      <div className="grid gap-4 @[960px]:grid-cols-2">
        {callMetrics.data
          ? <DailyPeaks title="Picos de chamadas na semana" days={callMetrics.data.info.history} metric="calls" color="var(--color-violet)"
              action={<PanelLink to="/admin/call-metrics">Ver histórico</PanelLink>} />
          : (
            <AdminSection title="Picos de chamadas na semana" actions={<PanelLink to="/admin/call-metrics">Ver histórico</PanelLink>}>
              {callMetrics.status === 'loading' ? <ChartSkeleton /> : <Unavailable>Não foi possível carregar as métricas de chamadas e transmissões.</Unavailable>}
            </AdminSection>
          )}
        <ReportsPanel insights={insightData} reports={reports} />
      </div>

      <div className="grid gap-4 @[960px]:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <AdminSection title="Atividade recente" actions={<PanelLink to="/admin/audit">Ver auditoria</PanelLink>}>
          {audit.status === 'ready' && audit.data
            ? <AuditList items={audit.data.items.slice(0, 6)} compact />
            : audit.status === 'loading'
              ? <SkeletonGroup label="Carregando…"><AuditListSkeleton /></SkeletonGroup>
              : <p className="text-label text-text-muted">Não foi possível carregar.</p>}
        </AdminSection>
        <AdminSection title="Serviços" actions={<PanelLink to="/admin/system">Ver sistema</PanelLink>}>
          {system.data
            ? <ServiceSummary info={system.data.info} insights={insightData} />
            : systemFailed
              ? <p className="text-label text-text-muted">Não foi possível carregar.</p>
              : <SkeletonGroup label="Carregando…"><AuditListSkeleton rows={3} /></SkeletonGroup>}
        </AdminSection>
      </div>
    </>
  );
}
