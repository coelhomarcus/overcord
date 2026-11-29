import { useState } from 'react';
import { Avatar } from '@/shared/Avatar';
import { BrandLogo } from '@/features/profile-preview/brandLogos';
import { formatFileSize } from '@/shared/lib/formatBytes';
import { LOCALE } from '@/shared/lib/locale';
import { plural } from '@/shared/lib/plural';
import { cn } from '@/shared/lib/utils';
import { EmptyState } from '@/shared/ui/empty-state';
import { RefreshIcon } from '@/shared/ui/icons';
import { AppLink } from '@/shared/ui/app-link';
import { Button } from '@/shared/ui/primitives/button';
import { TimeSeriesChart } from './AdminCharts';
import { AdminFieldRow, AdminFields, AdminPageTitle, AdminSection } from './AdminSection';
import { AdminSectionsSkeleton } from './AdminSkeletons';
import type { AdminConnectionsOverview, AdminProviderSummary, UsageCounts } from './adminApi';
import { chartDay, formatWhen } from './adminFormat';
import { useAdminConnections } from './adminResources';
import { DetailStatusView, RefreshFailedNotice } from './adminUi';
import { PROVIDER_NAME, SERVICE_NAME, syncErrorText } from './connectionText';

const number = new Intl.NumberFormat(LOCALE);
const ZERO: UsageCounts = { requests: 0, failures: 0, rateLimited: 0, bytes: 0 };
const add = (a: UsageCounts, b: UsageCounts): UsageCounts => ({
  requests: a.requests + b.requests, failures: a.failures + b.failures, rateLimited: a.rateLimited + b.rateLimited, bytes: a.bytes + b.bytes,
});

type Purpose = 'api' | 'media';
type Metric = 'requests' | 'bytes';

const PURPOSE_TEXT: Record<Purpose, string> = { api: 'Dados (APIs)', media: 'Imagens e vídeos (proxy)' };

function Figure({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="admin-panel admin-card-inset flex min-w-0 flex-col gap-1.5">
      <p className="text-label text-text-muted">{label}</p>
      <p className="admin-figure text-[1.75rem]">{value}</p>
      {note && <p className="text-caption text-text-muted">{note}</p>}
    </div>
  );
}

function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (value: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex w-fit gap-1 rounded-xl bg-fill-hover p-1">
      {options.map(([id, text]) => (
        <button key={id} type="button" role="radio" aria-checked={value === id} onClick={() => onChange(id)}
          className={cn('h-8 rounded-lg px-3 text-caption font-medium transition-colors focus-ring', value === id ? 'bg-surface-panel text-text-strong shadow-sm' : 'text-text-muted hover:text-text-primary')}>
          {text}
        </button>
      ))}
    </div>
  );
}

function UsageChart({ info }: { info: AdminConnectionsOverview }) {
  const [purpose, setPurpose] = useState<Purpose>('api');
  const [metric, setMetric] = useState<Metric>('requests');
  const [service, setService] = useState<string>('all');
  const services = info.usage.services.filter((name) => info.usage.rows.some((row) => row.service === name));
  const rows = info.usage.rows.filter((row) => row.purpose === purpose && (service === 'all' || row.service === service));
  const points = info.usage.days.map((day) => ({
    key: day, ...chartDay(day),
    value: rows.filter((row) => row.day === day).reduce((sum, row) => sum + row[metric], 0),
  }));
  const total = points.reduce((sum, point) => sum + (point.value ?? 0), 0);
  const format = metric === 'bytes' ? (value: number) => formatFileSize(value, LOCALE) : (value: number) => number.format(value);
  return (
    <AdminSection title="Uso por dia" description={`Os últimos 30 dias no fuso ${info.timeZone}. Cada requisição que o servidor fez a um serviço externo conta uma vez, com o tamanho da resposta.`}
      actions={<p className="text-right"><span className="block text-caption text-text-muted">Total no período</span><span className="text-title font-semibold text-text-strong tabular-nums">{format(total)}</span></p>}>
      <div className="flex flex-wrap items-center gap-2">
        <Segmented label="Tipo de tráfego" value={purpose} onChange={setPurpose} options={[['api', 'Dados'], ['media', 'Mídia']]} />
        <Segmented label="Medida" value={metric} onChange={setMetric} options={[['requests', 'Requisições'], ['bytes', 'Volume']]} />
        <Segmented label="Serviço" value={service} onChange={setService} options={[['all', 'Todos'], ...services.map((name): [string, string] => [name, SERVICE_NAME[name] ?? name])]} />
      </div>
      <TimeSeriesChart label={`${PURPOSE_TEXT[purpose]}, ${metric === 'bytes' ? 'volume' : 'requisições'} por dia`} kind="bar" points={points}
        formatValue={format} emptyText="Nenhuma chamada registrada no período" color={purpose === 'api' ? 'var(--color-chart-1)' : 'var(--color-chart-2)'} />
    </AdminSection>
  );
}

function ServiceTable({ info }: { info: AdminConnectionsOverview }) {
  const totals = (service: string, purpose: Purpose, rows: (UsageCounts & { service: string; purpose: string })[]) =>
    rows.filter((row) => row.service === service && row.purpose === purpose).reduce(add, ZERO);
  const services = info.usage.services.filter((name) =>
    info.usage.rows.some((row) => row.service === name) || info.usage.lastDay.some((row) => row.service === name));
  return (
    <AdminSection title="Por serviço" description="Últimas 24 horas e últimos 30 dias. Falhas incluem as recusas por limite de requisições, contadas à parte.">
      {services.length === 0 ? <EmptyState size="compact" title="Nenhuma chamada registrada ainda" description="Os números começam a aparecer depois da próxima sincronização ou da primeira imagem buscada." /> : (
        <div className="-mx-1 overflow-x-auto px-1">
          <table className="w-full min-w-[720px] border-collapse text-left text-label">
            <caption className="sr-only">Uso das APIs externas por serviço</caption>
            <thead>
              <tr className="text-caption text-text-muted">
                <th scope="col" className="pb-2 font-normal">Serviço</th>
                <th scope="col" className="pb-2 text-right font-normal">Requisições 24 h</th>
                <th scope="col" className="pb-2 text-right font-normal">Falhas 24 h</th>
                <th scope="col" className="pb-2 text-right font-normal">Requisições 30 d</th>
                <th scope="col" className="pb-2 text-right font-normal">Limite atingido 30 d</th>
                <th scope="col" className="pb-2 text-right font-normal">Dados 30 d</th>
                <th scope="col" className="pb-2 text-right font-normal">Mídia 30 d</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-divider">
              {services.map((service) => {
                const day = add(totals(service, 'api', info.usage.lastDay), totals(service, 'media', info.usage.lastDay));
                const api = totals(service, 'api', info.usage.rows);
                const media = totals(service, 'media', info.usage.rows);
                return (
                  <tr key={service} className="tabular-nums">
                    <th scope="row" className="py-3 pr-4 font-medium text-text-strong">{SERVICE_NAME[service] ?? service}</th>
                    <td className="py-3 text-right">{number.format(day.requests)}</td>
                    <td className={cn('py-3 text-right', day.failures > 0 && 'text-red-text')}>{number.format(day.failures)}</td>
                    <td className="py-3 text-right">{number.format(api.requests + media.requests)}</td>
                    <td className={cn('py-3 text-right', api.rateLimited + media.rateLimited > 0 && 'text-red-text')}>{number.format(api.rateLimited + media.rateLimited)}</td>
                    <td className="py-3 text-right">{formatFileSize(api.bytes, LOCALE)}</td>
                    <td className="py-3 text-right">{formatFileSize(media.bytes, LOCALE)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </AdminSection>
  );
}

function ProviderCard({ provider, policy }: { provider: AdminProviderSummary; policy: AdminConnectionsOverview['policy'] }) {
  const name = PROVIDER_NAME[provider.provider];
  const synced = provider.provider !== 'url';
  const spacing = provider.provider === 'github' ? policy.githubSyncIntervalMs : policy.providerRequestIntervalMs;
  return (
    <section aria-label={name} className="admin-panel admin-card-inset flex min-w-0 flex-col gap-4">
      <header className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span aria-hidden className="grid size-10 flex-none place-items-center rounded-xl bg-fill-hover"><BrandLogo kind={provider.provider === 'url' ? 'generic' : provider.provider} size={20} /></span>
          <div className="min-w-0">
            <h3 className="text-body font-medium text-text-strong">{name}</h3>
            <p className="text-caption text-text-muted">{plural(provider.accounts, `${number.format(provider.accounts)} conta`, `${number.format(provider.accounts)} contas`)}</p>
          </div>
        </div>
        {synced && !provider.configured && <span className="rounded-md bg-fill-hover px-2 py-0.5 text-caption font-medium text-text-secondary">Desativado no servidor</span>}
      </header>
      <p className="admin-figure text-[1.75rem]">{number.format(provider.total)}<span className="ml-1.5 text-label font-normal tracking-normal text-text-muted">{plural(provider.total, 'conexão', 'conexões')}</span></p>
      <AdminFields>
        <AdminFieldRow label="Visíveis no perfil">{number.format(provider.shown)}</AdminFieldRow>
        {synced && <>
          <AdminFieldRow label="Com falha">{provider.failing === 0 ? 'Nenhuma' : <span className="text-red-text">{number.format(provider.failing)}</span>}</AdminFieldRow>
          <AdminFieldRow label="Aguardando a primeira leitura">{number.format(provider.pending)}</AdminFieldRow>
          <AdminFieldRow label="Sincronizações nas próximas 24 h">{number.format(provider.dueNextDay)}</AdminFieldRow>
          <AdminFieldRow label="Dados guardados">{formatFileSize(provider.snapshotBytes, LOCALE)}</AdminFieldRow>
          <AdminFieldRow label="Última sincronização">{formatWhen(provider.lastSyncedAt)}</AdminFieldRow>
          <AdminFieldRow label="Intervalo entre chamadas">{`${number.format(spacing / 1000)} s`}</AdminFieldRow>
          {provider.waitingUntil && <AdminFieldRow label="Próxima chamada liberada em">{formatWhen(provider.waitingUntil)}</AdminFieldRow>}
        </>}
      </AdminFields>
      {provider.errors.length > 0 && (
        <ul className="flex flex-col gap-1 rounded-xl bg-fill-subtle p-3 text-caption">
          {provider.errors.map((error) => (
            <li key={error.code} className="flex justify-between gap-3"><span className="text-text-secondary">{syncErrorText(error.code)}</span><span className="font-medium text-text-strong tabular-nums">{number.format(error.count)}</span></li>
          ))}
        </ul>
      )}
    </section>
  );
}

function FailingConnections({ info }: { info: AdminConnectionsOverview }) {
  return (
    <AdminSection title="Conexões com falha" description="As que mais falharam primeiro. O servidor tenta de novo sozinho, com espera crescente; abra a conta para sincronizar agora ou remover.">
      {info.failing.length === 0 ? <EmptyState size="compact" title="Nenhuma conexão com falha" /> : (
        <ul className="flex flex-col divide-y divide-border-divider">
          {info.failing.map((row) => (
            <li key={row.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3 first:pt-0 last:pb-0">
              <AppLink to={`/admin/users/${row.user.id}?tab=connections`} className="flex min-w-0 flex-1 basis-56 items-center gap-3 rounded-lg focus-ring">
                <Avatar id={row.user.id} name={row.user.displayName} avatar={row.user.avatar} avatarColor={row.user.avatarColor} size={32} />
                <span className="min-w-0">
                  <span className="block truncate text-label font-medium text-text-strong hover:underline">{row.user.displayName}</span>
                  <span className="block truncate text-caption text-text-muted">{`${PROVIDER_NAME[row.provider]} · @${row.value}`}</span>
                </span>
              </AppLink>
              <span className="text-caption text-red-text">{syncErrorText(row.syncError)}</span>
              <span className="text-caption text-text-muted tabular-nums">{`${plural(row.attempts, `${row.attempts} tentativa`, `${row.attempts} tentativas`)} · próxima ${formatWhen(row.nextSyncAt)}`}</span>
            </li>
          ))}
        </ul>
      )}
    </AdminSection>
  );
}

export function ConnectionsPage() {
  const resource = useAdminConnections();
  const info = resource.data?.info;
  const refresh = (
    <Button type="button" variant="secondary" className="h-9" disabled={resource.refreshing} onClick={() => void resource.refresh()}>
      <RefreshIcon aria-hidden className={cn('size-4', resource.refreshing && 'motion-safe:animate-spin')} />
      {resource.refreshing ? 'Atualizando…' : 'Atualizar'}
    </Button>
  );
  const title = <AdminPageTitle title="Conexões e APIs externas" actions={refresh}
    description="As contas que os usuários conectaram (Steam, Twitch, GitHub, MyAnimeList) e o quanto o servidor busca desses serviços para manter perfis, Murais e imagens." />;

  if (!info) {
    return <>{title}<DetailStatusView status={resource.status} missing="Este servidor ainda não informa o uso de conexões." failed="Não foi possível carregar as conexões."
      backTo="/admin" backLabel="Voltar à visão geral" onRetry={() => void resource.refresh()} skeleton={<AdminSectionsSkeleton />} /></>;
  }
  const lastDay = info.usage.lastDay.reduce(add, ZERO);
  const lastDayApi = info.usage.lastDay.filter((row) => row.purpose === 'api').reduce(add, ZERO);
  const lastDayMedia = info.usage.lastDay.filter((row) => row.purpose === 'media').reduce(add, ZERO);
  const due = info.providers.reduce((sum, provider) => sum + provider.dueNextDay, 0);
  const stored = info.providers.reduce((sum, provider) => sum + provider.snapshotBytes, 0);
  const connections = info.providers.reduce((sum, provider) => sum + provider.total, 0);

  return (
    <>
      {title}
      {resource.refreshFailed && <RefreshFailedNotice refreshing={resource.refreshing} onRetry={() => void resource.refresh()} />}
      <div className="grid gap-4 @[700px]:grid-cols-2 @[1100px]:grid-cols-4">
        <Figure label="Requisições nas últimas 24 h" value={number.format(lastDay.requests)}
          note={`${number.format(lastDayApi.requests)} de dados, ${number.format(lastDayMedia.requests)} de mídia`} />
        <Figure label="Baixado nas últimas 24 h" value={formatFileSize(lastDay.bytes, LOCALE)}
          note={`${formatFileSize(lastDayApi.bytes, LOCALE)} de dados, ${formatFileSize(lastDayMedia.bytes, LOCALE)} de mídia`} />
        <Figure label="Falhas nas últimas 24 h" value={number.format(lastDay.failures)}
          note={lastDay.rateLimited > 0 ? plural(lastDay.rateLimited, `${lastDay.rateLimited} por limite de requisições`, `${lastDay.rateLimited} por limite de requisições`) : 'Nenhuma por limite de requisições'} />
        <Figure label="Sincronizações nas próximas 24 h" value={number.format(due)}
          note={`${number.format(connections)} conexões, ${formatFileSize(stored, LOCALE)} guardados`} />
      </div>
      <UsageChart info={info} />
      <ServiceTable info={info} />
      <section aria-label="Por tipo de conexão" className="grid gap-4 @[760px]:grid-cols-2 @[1180px]:grid-cols-3">
        {info.providers.map((provider) => <ProviderCard key={provider.provider} provider={provider} policy={info.policy} />)}
      </section>
      <FailingConnections info={info} />
      <AdminSection title="Como o servidor busca" description="As regras que limitam o que cada conexão custa aos serviços.">
        <AdminFields>
          <AdminFieldRow label="Leitura de cada conexão">{`Uma vez a cada ${number.format(info.policy.syncIntervalMs / 3_600_000)} h, ou ao conectar`}</AdminFieldRow>
          <AdminFieldRow label="Espaço entre chamadas ao mesmo serviço">{`${number.format(info.policy.providerRequestIntervalMs / 1000)} s (GitHub: ${number.format(info.policy.githubSyncIntervalMs / 1000)} s)`}</AdminFieldRow>
          <AdminFieldRow label="Conexões por conta">{`Até ${info.policy.maxConnections}`}</AdminFieldRow>
          <AdminFieldRow label="Imagens">{info.services.mediaProxy ? 'Pelo proxy de mídia, com cache: cada imagem é baixada uma vez por cache' : 'Proxy de mídia desligado: o navegador busca direto do serviço e nada é contado'}</AdminFieldRow>
          <AdminFieldRow label="Twitch ao vivo">Consultado quando alguém abre um Mural com o widget, com cache de 1 minuto</AdminFieldRow>
        </AdminFields>
      </AdminSection>
    </>
  );
}
