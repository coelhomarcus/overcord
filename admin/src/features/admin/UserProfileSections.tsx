import { useState } from 'react';
import type { CSSProperties } from 'react';
import { ProfilePreview } from '@/features/profile-preview/ProfilePreview';
import { BrandLogo } from '@/features/profile-preview/brandLogos';
import { linkInfo } from '@/features/profile-preview/profileLinks';
import { widgetName } from '@/features/profile-preview/wallTypes';
import { useNow } from '@/shared/hooks/useNow';
import { formatFileSize } from '@/shared/lib/formatBytes';
import { LOCALE } from '@/shared/lib/locale';
import { plural } from '@/shared/lib/plural';
import { EmptyState } from '@/shared/ui/empty-state';
import { ArrowSquareOutIcon, EyeSlashIcon, RefreshIcon, TrashIcon } from '@/shared/ui/icons';
import { Button } from '@/shared/ui/primitives/button';
import { fetchAdminUserProfile, removeUserConnection, resyncUserConnection, type AdminConnection, type AdminUserProfile } from './adminApi';
import { AdminFieldRow, AdminFields, AdminSection } from './AdminSection';
import { AdminSectionsSkeleton } from './AdminSkeletons';
import { AdminTextLink, DetailStatusView, RefreshFailedNotice } from './adminUi';
import { formatWhen } from './adminFormat';
import { CONNECTION_STATUS_TEXT, PROVIDER_NAME, syncErrorText } from './connectionText';
import { ReasonDialog } from './ReasonDialog';
import { useAdminDetail } from './useAdminDetail';

const STATUS_TONE: Record<AdminConnection['status'], string> = {
  ready: 'var(--color-green)', pending: 'var(--color-yellow)', error: 'var(--color-red)',
};

function StatusChip({ tone, children }: { tone: string; children: string }) {
  return (
    <span className="admin-badge-tone inline-flex flex-none items-center gap-1.5 rounded-md border px-2 py-0.5 text-caption font-medium text-text-strong"
      style={{ '--badge': tone } as CSSProperties}>
      <span aria-hidden className="size-1.5 flex-none rounded-full" style={{ background: tone }} />
      {children}
    </span>
  );
}

/** When the worker reads the connection again: "em 3 h", "agora", or late when its turn passed. */
function nextSyncText(iso: string | null, now: number): string {
  if (!iso) return 'Não sincroniza: é um link simples';
  const ms = Date.parse(iso) - now;
  if (ms <= 60_000) return 'Na fila agora';
  const relative = new Intl.RelativeTimeFormat(LOCALE, { numeric: 'auto' });
  const hours = ms / 3_600_000;
  return `${formatWhen(iso)} (${hours < 1 ? relative.format(Math.round(ms / 60_000), 'minute') : relative.format(Math.round(hours), 'hour')})`;
}

type Pending = { action: 'resync' | 'remove'; connection: AdminConnection } | null;

function ConnectionCard({ connection, onResync, onRemove }: { connection: AdminConnection; onResync: () => void; onRemove: () => void }) {
  const now = useNow();
  const kind = connection.provider === 'url' ? linkInfo(connection.url)?.kind ?? 'generic' : connection.provider;
  const name = connection.provider === 'url' ? linkInfo(connection.url)?.label ?? 'Link' : PROVIDER_NAME[connection.provider];
  return (
    <li className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="flex min-w-0 flex-1 basis-60 items-start gap-3">
          <span aria-hidden className="grid size-10 flex-none place-items-center rounded-xl bg-fill-hover text-text-strong"><BrandLogo kind={kind} size={20} /></span>
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-label font-medium text-text-strong">
              <span>{name}</span>
              <StatusChip tone={STATUS_TONE[connection.status]}>{connection.syncing ? 'Sincronizando agora' : CONNECTION_STATUS_TEXT[connection.status]}</StatusChip>
              {!connection.showOnProfile && (
                <span className="inline-flex items-center gap-1 text-caption font-normal text-text-muted"><EyeSlashIcon size={14} aria-hidden />Oculta no perfil</span>
              )}
            </p>
            <a href={connection.url} target="_blank" rel="noreferrer" className="mt-0.5 inline-flex max-w-full items-center gap-1 text-caption text-text-muted hover:text-text-primary hover:underline">
              <span className="truncate">{connection.provider === 'url' ? connection.url : `@${connection.value}`}</span>
              <ArrowSquareOutIcon size={12} aria-hidden className="flex-none" />
            </a>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 [&_button]:h-9 [&_button]:px-3">
          {connection.provider !== 'url' && (
            <Button type="button" size="sm" variant="secondary" disabled={connection.syncing} onClick={onResync}>
              <RefreshIcon size={16} aria-hidden />Sincronizar agora
            </Button>
          )}
          <Button type="button" size="sm" variant="danger-outline" onClick={onRemove}><TrashIcon size={16} aria-hidden />Remover</Button>
        </div>
      </div>
      {connection.provider !== 'url' && (
        <dl className="grid grid-cols-1 gap-x-6 gap-y-2 rounded-xl bg-fill-subtle p-3.5 text-caption @[640px]:grid-cols-2 @[960px]:grid-cols-3">
          <div><dt className="text-text-muted">Última sincronização</dt><dd className="font-medium text-text-strong">{connection.syncedAt ? formatWhen(connection.syncedAt) : 'Nunca'}</dd></div>
          <div><dt className="text-text-muted">Próxima sincronização</dt><dd className="font-medium text-text-strong">{nextSyncText(connection.nextSyncAt, now)}</dd></div>
          <div><dt className="text-text-muted">Dados guardados</dt><dd className="font-medium text-text-strong tabular-nums">{formatFileSize(connection.snapshotBytes, LOCALE)}</dd></div>
          <div>
            <dt className="text-text-muted">Widgets disponíveis</dt>
            <dd className="font-medium text-text-strong">{connection.widgets.length ? connection.widgets.map(widgetName).join(', ') : 'Nenhum ainda'}</dd>
          </div>
          <div>
            <dt className="text-text-muted">No Mural</dt>
            <dd className="font-medium text-text-strong">{connection.onWall.length ? connection.onWall.map(widgetName).join(', ') : 'Nenhum'}</dd>
          </div>
          {connection.syncError && (
            <div>
              <dt className="text-text-muted">Último erro</dt>
              <dd className="font-medium text-red-text">{`${syncErrorText(connection.syncError)} · ${plural(connection.attempts, `${connection.attempts} tentativa`, `${connection.attempts} tentativas`)}`}</dd>
            </div>
          )}
        </dl>
      )}
    </li>
  );
}

function ConnectionsTab({ userId, username, data, mutate }: {
  userId: string; username: string; data: AdminUserProfile; mutate: (action: () => Promise<unknown>) => Promise<void>;
}) {
  const [pending, setPending] = useState<Pending>(null);
  const { connections } = data;
  const synced = connections.filter((connection) => connection.provider !== 'url');
  const stored = connections.reduce((sum, connection) => sum + connection.snapshotBytes, 0);
  const failing = connections.filter((connection) => connection.status === 'error').length;
  const target = pending?.connection;
  const targetName = target ? (target.provider === 'url' ? target.url : `${PROVIDER_NAME[target.provider]} @${target.value}`) : '';

  return (
    <>
      <AdminSection title="Resumo das conexões" description="O que esta conta conectou e quanto disso o servidor busca e guarda dos serviços externos.">
        <AdminFields>
          <AdminFieldRow label="Conexões">{plural(connections.length, `${connections.length} conexão`, `${connections.length} conexões`, 'Nenhuma')}</AdminFieldRow>
          <AdminFieldRow label="Sincronizadas com serviços">{`${synced.length}, uma leitura a cada 24 horas cada`}</AdminFieldRow>
          <AdminFieldRow label="Com falha">{failing === 0 ? 'Nenhuma' : String(failing)}</AdminFieldRow>
          <AdminFieldRow label="Dados guardados dos serviços">{formatFileSize(stored, LOCALE)}</AdminFieldRow>
          <AdminFieldRow label="Visão da instância"><AdminTextLink to="/admin/connections">Ver uso das APIs externas</AdminTextLink></AdminFieldRow>
        </AdminFields>
      </AdminSection>
      <AdminSection title="Conexões" description="Na ordem do perfil, as ocultas incluídas. Sincronizar ou remover pede um motivo e fica registrado no histórico.">
        {connections.length === 0
          ? <EmptyState size="compact" title="Nenhuma conexão" description="A conta não conectou nenhum serviço nem adicionou links." />
          : (
            <ul className="flex flex-col divide-y divide-border-divider">
              {connections.map((connection) => (
                <ConnectionCard key={connection.id} connection={connection}
                  onResync={() => setPending({ action: 'resync', connection })}
                  onRemove={() => setPending({ action: 'remove', connection })} />
              ))}
            </ul>
          )}
      </AdminSection>
      <ReasonDialog open={pending?.action === 'resync'} onOpenChange={(open) => !open && setPending(null)} title="Sincronizar agora"
        description={`A conexão ${targetName} de @${username} volta ao início da fila. O servidor mantém o intervalo entre chamadas de cada serviço.`}
        confirmLabel="Sincronizar"
        onSubmit={(reason) => (target ? mutate(() => resyncUserConnection(userId, target.id, reason)) : Promise.resolve())} />
      <ReasonDialog open={pending?.action === 'remove'} onOpenChange={(open) => !open && setPending(null)} title="Remover conexão"
        description={`A conexão ${targetName} sai do perfil de @${username}, com os widgets dela no Mural. A conta pode conectar de novo.`}
        confirmLabel="Remover" destructive
        onSubmit={(reason) => (target ? mutate(() => removeUserConnection(userId, target.id, reason)) : Promise.resolve())} />
    </>
  );
}

/** The Preview and Connections tabs of an account, from `GET /api/admin/users/:id/profile`. */
export function UserProfileSections({ userId, username, tab }: { userId: string; username: string; tab: 'preview' | 'connections' }) {
  const { data, status, refresh, mutate, refreshing, refreshFailed, reload } = useAdminDetail(userId, fetchAdminUserProfile);
  if (!data) {
    return <DetailStatusView status={status} missing="Perfil não encontrado." failed="Não foi possível carregar o perfil." backTo="/admin/users" backLabel="Voltar à lista"
      onRetry={reload} skeleton={<AdminSectionsSkeleton sections={2} />} />;
  }
  return (
    <div className="flex flex-col gap-6">
      {refreshFailed && <RefreshFailedNotice refreshing={refreshing} onRetry={() => void refresh()} />}
      {tab === 'preview'
        ? (
          <section aria-label="Prévia do perfil" className="flex flex-col gap-3">
            <p className="text-label text-text-muted">O perfil como qualquer pessoa o vê ao abri-lo no Overcord: banner, foto, bio, insígnias, conexões e Mural. Nada aqui altera a conta.</p>
            <ProfilePreview data={data} />
          </section>
        )
        : <ConnectionsTab userId={userId} username={username} data={data} mutate={mutate} />}
    </div>
  );
}
