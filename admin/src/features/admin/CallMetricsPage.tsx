import { Button } from '@/shared/ui/primitives/button';
import { RefreshIcon } from '@/shared/ui/icons';
import { cn } from '@/shared/lib/utils';
import { AdminPageTitle } from './AdminSection';
import { AdminSectionsSkeleton } from './AdminSkeletons';
import { CallMetricsSummary } from './CallMetricsSummary';
import { DailyPeaks } from './DailyPeaks';
import { useAdminCallMetrics } from './adminResources';

export function CallMetricsPage() {
  const metrics = useAdminCallMetrics();
  const info = metrics.data?.info;

  return (
    <>
      <AdminPageTitle title="Chamadas e transmissões" description="Quantas chamadas e transmissões de tela acontecem agora e o pico de cada dia da semana." actions={(
        <Button type="button" variant="secondary" className="h-9" disabled={metrics.refreshing} onClick={() => void metrics.refresh()}>
          <RefreshIcon aria-hidden className={cn('size-4', metrics.refreshing && 'motion-safe:animate-spin')} />
          {metrics.refreshing ? 'Atualizando…' : 'Atualizar'}
        </Button>
      )} />
      <CallMetricsSummary metrics={metrics} showAccountsInCall />
      {info ? (
        <section aria-label="Picos dos últimos 7 dias" className="flex flex-col gap-3">
          <div>
            <h2 className="text-title font-semibold text-text-strong">Picos dos últimos 7 dias</h2>
            <p className="mt-1 text-label text-text-muted">{`Maior total observado por dia, no fuso ${info.timeZone}. Dias sem dados aparecem como lacunas no gráfico.`}</p>
          </div>
          <div className="grid gap-4 @[750px]:grid-cols-2">
            <DailyPeaks title="Picos de chamadas" days={info.history} metric="calls" color="var(--color-chart-3)" />
            <DailyPeaks title="Picos de telas transmitindo" days={info.history} metric="screens" />
          </div>
        </section>
      ) : metrics.status === 'loading' && <AdminSectionsSkeleton />}
    </>
  );
}
