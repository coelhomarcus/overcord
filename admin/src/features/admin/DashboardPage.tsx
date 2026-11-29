import { useId, type ReactNode } from 'react';
import { categoryLabel } from '@/features/reports/reportCategories';
import { AppLink } from '@/shared/ui/app-link';
import { Button, buttonVariants } from '@/shared/ui/primitives/button';
import { Skeleton, SkeletonGroup } from '@/shared/ui/primitives/skeleton';
import { ArrowRightIcon, CaretRightIcon, CheckCircleIcon, RefreshIcon, WarningIcon } from '@/shared/ui/icons';
import { cn } from '@/shared/lib/utils';
import { formatFileSize } from '@/shared/lib/formatBytes';
import { AdminNotice } from './AdminNotice';
import { DonutChart, RadialGauge, TimeSeriesChart, UnboundedFigure } from './AdminCharts';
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
  reviewing: 'var(--color-chart-4)',
  resolved: 'var(--color-state-good)',
  dismissed: 'var(--color-surface-500)',
} as const;

/** A growth figure, drawn rising in green beside its number, like the panels' trend lines. */
function Growth({ children }: { children: ReactNode }) {
  return (
    <span className="mt-1.5 flex items-center gap-1 text-caption wrap-anywhere text-text-muted">
      <svg aria-hidden viewBox="0 0 16 16" className="size-3.5 flex-none text-green">
        <path d="M2.5 11.5 6.5 7.5 9 10l4.5-4.5M10 5.5h3.5V9" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {children}
    </span>
  );
}

/** One of the figures beside the growth chart: what it counts, the number, and how it is changing. */
function StatLine({ label, value, detail, growth, to, meter, color }: {
  label: string;
  value?: string;
  detail?: ReactNode;
  /** `detail` is an increase, drawn with the rising mark */
  growth?: boolean;
  to: string;
  meter?: number;
  color: string;
}) {
  return (
    <AppLink to={to} className="group -m-2 flex min-w-0 flex-col rounded-xl p-2 focus-ring transition-colors hover:bg-fill-subtle">
      <p className="flex items-center justify-between gap-2 text-label text-text-primary">
        {label}
        <CaretRightIcon size={14} aria-hidden className="text-text-faint transition-transform group-hover:translate-x-0.5 group-hover:text-text-strong" />
      </p>
      <div className="admin-figure mt-1 text-[clamp(1.75rem,1.45rem+0.9vw,2.25rem)] wrap-anywhere">
        {value ?? <Skeleton className="my-1.5 h-7 w-24" />}
      </div>
      {detail
        ? growth ? <Growth>{detail}</Growth> : <p className="mt-1.5 text-caption wrap-anywhere text-text-muted">{detail}</p>
        : value === undefined && <Skeleton shape="text" className="mt-2 h-2.5 w-28" />}
      {meter !== undefined && (
        <div aria-hidden className="mt-2.5 h-2.5 overflow-hidden rounded-[4px] bg-chart-rest">
          <div className="admin-hatch h-full rounded-[4px]" style={{ width: `${Math.min(100, Math.max(1.5, meter * 100))}%`, backgroundColor: color }} />
        </div>
      )}
    </AppLink>
  );
}

function PanelLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <AppLink to={to} className={buttonVariants({ variant: 'outline', size: 'sm', className: 'h-8 gap-1.5 rounded-lg px-2.5 text-text-primary [&_svg]:size-3.5' })}>
      {children}<ArrowRightIcon size={14} aria-hidden />
    </AppLink>
  );
}

function Unavailable({ children }: { children: ReactNode }) {
  return <p className="my-auto py-6 text-center text-label text-text-muted">{children}</p>;
}

function ChartSkeleton() {
  return <Skeleton className="h-50 w-full rounded-xl" />;
}

/** The overview's main panel: every account, its growth by day, and the instance's live figures beside it. */
function Headline({ system, insights, insightsStatus, callMetrics }: {
  system?: SystemInfo;
  insights?: AdminInsights;
  insightsStatus: ReturnType<typeof useAdminInsights>['status'];
  callMetrics: ReturnType<typeof useAdminCallMetrics>;
}) {
  const headingId = useId();
  const number = new Intl.NumberFormat(LOCALE);
  const percent = new Intl.NumberFormat(LOCALE, { style: 'percent', maximumFractionDigits: 1 });
  const current = callMetrics.data?.info.current;
  const accounts = system?.accounts;
  const online = current?.onlineAccounts ?? system?.connections.onlineAccounts;
  const newAccounts = insights?.days.reduce((sum, day) => sum + day.accounts, 0);
  const newServers = insights?.days.reduce((sum, day) => sum + day.servers, 0);

  return (
    <section aria-labelledby={headingId} className="admin-panel @container grid min-w-0 @[760px]:grid-cols-[minmax(0,1fr)_minmax(13rem,16rem)]">
      <div className="admin-card-inset flex min-w-0 flex-col gap-5 @[760px]:py-6">
        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
          {/* the label comes first for a screen reader ("Total de contas 12.480"); the number is drawn above it */}
          <AppLink to="/admin/users" className="group -m-1.5 flex min-w-0 flex-col rounded-xl p-1.5 focus-ring">
            <p className="order-2 mt-1 text-label text-text-muted group-hover:text-text-primary">Total de contas</p>
            <div className="admin-figure order-1 text-[clamp(2.25rem,1.8rem+1.4vw,3rem)] leading-none wrap-anywhere">
              {accounts ? number.format(accounts.total) : <Skeleton className="h-11 w-36" />}
            </div>
            <div className="order-3">
              {newAccounts !== undefined
                ? <Growth>{`+${number.format(newAccounts)} nos últimos 30 dias`}</Growth>
                : accounts && <p className="mt-1 text-caption text-text-muted">{plural(accounts.newLastHour, `${number.format(accounts.newLastHour)} nova na última hora`, `${number.format(accounts.newLastHour)} novas na última hora`)}</p>}
            </div>
          </AppLink>
          <div className="flex flex-col items-start gap-1 @[520px]:items-end @[520px]:text-right">
            <h2 id={headingId} className="flex items-center gap-2 text-label text-text-primary">
              <span aria-hidden className="size-2.5 rounded-[3px] bg-chart-1" />Novas contas por dia
            </h2>
            {insights && <p className="text-caption text-text-muted">{`Últimos 30 dias, no fuso ${insights.timeZone}.`}</p>}
          </div>
        </div>
        {insights
          ? <TimeSeriesChart kind="bar" label="Novas contas por dia" emptyText="Sem dados" height={236}
              points={insights.days.map((day) => ({ key: day.day, value: day.accounts, ...chartDay(day.day) }))}
              formatValue={(value) => plural(value, `${number.format(value)} conta nova`, `${number.format(value)} contas novas`)} />
          : insightsStatus === 'loading' ? <ChartSkeleton /> : <Unavailable>Os gráficos de crescimento não estão disponíveis neste servidor.</Unavailable>}
      </div>
      <div className="admin-card-inset flex min-w-0 flex-col justify-between gap-6 border-t border-border-divider @[760px]:border-t-0 @[760px]:border-l @[760px]:py-7">
        <StatLine label="Online agora" to="/admin/system" color="var(--color-chart-4)"
          value={online === undefined ? undefined : number.format(online)}
          detail={accounts && online !== undefined && accounts.total > 0 && `${percent.format(online / accounts.total)} das contas`}
          meter={accounts && online !== undefined && accounts.total > 0 ? online / accounts.total : undefined} />
        <StatLine label="Chamadas ativas" to="/admin/call-metrics" color="var(--color-chart-3)"
          value={current && number.format(current.calls)}
          detail={current && [
            plural(current.accountsInCall, `${number.format(current.accountsInCall)} conta em chamada`, `${number.format(current.accountsInCall)} contas em chamada`),
            current.screens && plural(current.screens.count, `${number.format(current.screens.count)} tela`, `${number.format(current.screens.count)} telas`),
          ].filter(Boolean).join(' · ')} />
        <StatLine label="Servidores" to="/admin/servers" color="var(--color-chart-2)" growth={newServers !== undefined}
          value={insights && number.format(insights.servers.total)}
          detail={newServers !== undefined && `+${number.format(newServers)} nos últimos 30 dias`} />
      </div>
    </section>
  );
}

function CapacityPanel({ info }: { info?: SystemInfo }) {
  const number = new Intl.NumberFormat(LOCALE);
  const percent = (value: number, max: number) => new Intl.NumberFormat(LOCALE, { style: 'percent', maximumFractionDigits: 0 }).format(value / max);
  const { connections, storage } = info ?? {};
  return (
    <AdminSection title="Capacidade" actions={<PanelLink to="/admin/system">Ver sistema</PanelLink>}>
      {connections && storage ? (
        <div className="grid flex-1 grid-cols-2 place-items-center gap-x-4 gap-y-6 py-1 @[1000px]:grid-cols-1 @[1000px]:content-around">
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
      ) : <div className="grid grid-cols-2 place-items-center gap-4 py-4 @[1000px]:grid-cols-1"><Skeleton className="h-21 w-42 rounded-t-full" /><Skeleton className="h-21 w-42 rounded-t-full" /></div>}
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
        <h3 id={openReportsId} className="mb-1 text-label font-medium text-text-strong">Denúncias abertas</h3>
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
      <div className="grid gap-5 @[1000px]:grid-cols-[minmax(0,2.15fr)_minmax(0,1fr)]">
        {system.status === 'loading'
          ? <SkeletonGroup label="Carregando…"><Headline insights={insightData} insightsStatus={insights.status} callMetrics={callMetrics} /></SkeletonGroup>
          : <Headline system={system.data?.info} insights={insightData} insightsStatus={insights.status} callMetrics={callMetrics} />}
        {!systemFailed && <CapacityPanel info={system.data?.info} />}
      </div>

      <div className="grid gap-5 @[1000px]:grid-cols-[minmax(0,2.15fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-5">
          <div className="grid gap-5 @[760px]:grid-cols-2">
            {callMetrics.data
              ? <DailyPeaks title="Picos de chamadas na semana" days={callMetrics.data.info.history} metric="calls" color="var(--color-chart-3)"
                  action={<PanelLink to="/admin/call-metrics">Ver histórico</PanelLink>} />
              : (
                <AdminSection title="Picos de chamadas na semana" actions={<PanelLink to="/admin/call-metrics">Ver histórico</PanelLink>}>
                  {callMetrics.status === 'loading' ? <ChartSkeleton /> : <Unavailable>Não foi possível carregar as métricas de chamadas e transmissões.</Unavailable>}
                </AdminSection>
              )}
            <ReportsPanel insights={insightData} reports={reports} />
          </div>
          <AdminSection title="Serviços" description="O que a instância precisa para funcionar." actions={<PanelLink to="/admin/system">Ver sistema</PanelLink>}>
            {system.data
              ? <ServiceSummary info={system.data.info} insights={insightData} />
              : systemFailed
                ? <p className="text-label text-text-muted">Não foi possível carregar.</p>
                : <SkeletonGroup label="Carregando…"><AuditListSkeleton rows={3} /></SkeletonGroup>}
          </AdminSection>
        </div>
        <AdminSection title="Atividade recente" description="As últimas ações dos administradores." actions={<PanelLink to="/admin/audit">Ver auditoria</PanelLink>}>
          {audit.status === 'ready' && audit.data
            ? <AuditList items={audit.data.items.slice(0, 8)} compact />
            : audit.status === 'loading'
              ? <SkeletonGroup label="Carregando…"><AuditListSkeleton /></SkeletonGroup>
              : <p className="text-label text-text-muted">Não foi possível carregar.</p>}
        </AdminSection>
      </div>
    </>
  );
}
