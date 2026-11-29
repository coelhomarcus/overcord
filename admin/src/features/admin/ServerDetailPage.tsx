import { useCallback, useState } from 'react';
import { useParams } from 'react-router';
import { Avatar } from '@/shared/Avatar';
import { Button } from '@/shared/ui/primitives/button';
import { useCursorList } from '@/shared/hooks/useCursorList';
import { HashIcon, SpeakerHighIcon } from '@/shared/ui/icons';
import { ServerIcon } from '@/shared/ui/ServerIcon';
import { assignServerOwner, deleteServer, fetchAdminServer, fetchAudit, reactivateServer, suspendServer } from './adminApi';
import type { AdminServerDetail, AdminServerMember } from './adminApi';
import { AdminDetailTabs } from './AdminDetailTabs';
import { AdminEntityHeader } from './AdminEntityHeader';
import { AdminActionRow, AdminFieldRow, AdminFields, AdminSection } from './AdminSection';
import { ReasonDialog } from './ReasonDialog';
import { formatWhen } from './adminFormat';
import { AdminTextLink, AuditList, Badge, DetailStatusView, ListChrome, RefreshFailedNotice, AdminBackLink } from './adminUi';
import { RESTORE_LIST, useAdminBack } from './useAdminBack';
import { useAdminDetail } from './useAdminDetail';
import { useAdminQuery } from './useAdminQuery';
import type { QuerySchema } from './useAdminQuery';
import { AuditListSkeleton } from './AdminSkeletons';
import { AppLink } from '@/shared/ui/app-link';

type Dialog = 'suspend' | 'reactivate' | 'delete' | { owner: AdminServerMember } | null;

const TABS = ['overview', 'members', 'channels', 'moderation', 'history'] as const;
type Tab = (typeof TABS)[number];
const QUERY: QuerySchema<'tab'> = { tab: { default: 'overview', allowed: TABS } };

/** Members fetched beyond the first page, tied to the detail they were fetched
 * against: after a refresh (a new `detail`) they are dropped with it instead of
 * hanging off a cursor that no longer matches. */
interface MoreMembers { base: AdminServerDetail; items: AdminServerMember[]; cursor: string | null }

/** Keyed by id so a different server never inherits dialogs or loaded members. */
export function ServerDetailPage() {
  const { id = '' } = useParams();
  return <ServerDetail key={id} id={id} />;
}

/** The whole audit trail of the server, by cursor. `revision` re-reads it after something changed. */
function ServerHistory({ id, revision }: { id: string; revision: string }) {
  const fetchPage = useCallback((cursor: string | null) => fetchAudit({ targetType: 'server', targetId: id }, cursor), [id]);
  const list = useCursorList(fetchPage, id, { getKey: (row) => row.id, revision });
  return (
    <AdminSection title="Histórico completo" description="Tudo o que a administração registrou sobre este servidor, da ação mais recente à mais antiga.">
      <ListChrome list={list} empty={{ title: 'Nenhuma ação registrada sobre este servidor', compact: true }} skeleton={<AuditListSkeleton />}><AuditList items={list.items} /></ListChrome>
    </AdminSection>
  );
}

/** Administrative detail of a server. Deliberately offers no way to open its
 * channels: an admin sees who is in it and acts on it, without joining. */
function ServerDetail({ id }: { id: string }) {
  const back = useAdminBack('/admin/servers');
  const { filters } = useAdminQuery(QUERY);
  const tab = filters.tab as Tab;
  const { data: detail, status, refresh, mutate, refreshing, refreshFailed, reload } = useAdminDetail(id, (serverId) => fetchAdminServer(serverId));
  const [dialog, setDialog] = useState<Dialog>(null);
  const [deleted, setDeleted] = useState(false);
  const [more, setMore] = useState<MoreMembers | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState(false);

  async function loadMoreMembers() {
    if (!detail || loadingMore) return;
    const base = detail;
    const cursor = more?.base === base ? more.cursor : base.members.nextCursor;
    if (!cursor) return;
    setLoadingMore(true);
    setLoadMoreError(false);
    try {
      const page = await fetchAdminServer(id, cursor);
      setMore((prev) => ({ base, items: [...(prev?.base === base ? prev.items : []), ...page.members.items], cursor: page.members.nextCursor }));
    } catch {
      setLoadMoreError(true);
    } finally {
      setLoadingMore(false);
    }
  }

  if (deleted) return <p className="py-8 text-center text-label text-text-muted">Servidor excluído. <AdminTextLink to={back}>Voltar à lista</AdminTextLink></p>;
  if (!detail) return <DetailStatusView status={status} missing="Servidor não encontrado." failed="Não foi possível carregar o servidor." backTo={back} backLabel="Voltar" onRetry={reload} />;

  const { server } = detail;
  const extra = more?.base === detail ? more : null;
  const members = [...detail.members.items, ...(extra?.items ?? [])];
  const nextCursor = extra ? extra.cursor : detail.members.nextCursor;
  const suspended = server.status === 'suspended';
  const name = server.name || 'Servidor sem nome';
  const ownerDialog = typeof dialog === 'object' && dialog !== null ? dialog.owner : null;

  return (
    <div className="flex flex-col gap-6">
      <AdminBackLink to={back} state={RESTORE_LIST}>Servidores</AdminBackLink>
      {refreshFailed && <RefreshFailedNotice refreshing={refreshing} onRetry={() => void refresh()} />}

      <AdminEntityHeader
        square
        avatar={<ServerIcon id={server.id} name={server.name} icon={server.icon} size={72} active />}
        title={name}
        id={server.id}
        badges={<>{!server.ownerId && <span className="inline-flex rounded-sm bg-yellow/15 px-1.5 py-0.5 text-micro font-medium text-yellow">Sem dono</span>}<Badge value={server.status} /></>}
      />

      <AdminDetailTabs<Tab>
        label="Seções do servidor"
        active={tab}
        defaultTab="overview"
        tabs={[
          { id: 'overview', label: 'Resumo' },
          { id: 'members', label: `Membros (${server.memberCount})` },
          { id: 'channels', label: `Canais (${server.channelCount})` },
          { id: 'moderation', label: 'Moderação' },
          { id: 'history', label: 'Histórico' },
        ]}
      />

      {tab === 'overview' && (
        <AdminSection title="Servidor">
          <AdminFields>
            <AdminFieldRow label="Dono atual">
              {server.ownerId ? <AppLink to={`/admin/users/${server.ownerId}`} className="hover:underline">@{server.ownerUsername}</AppLink> : 'nenhum (servidor sem dono)'}
            </AdminFieldRow>
            <AdminFieldRow label="Situação">{suspended ? `Suspenso: “${server.statusReason}”` : 'Ativa'}</AdminFieldRow>
            <AdminFieldRow label="Criado em">{formatWhen(server.createdAt)}</AdminFieldRow>
            <AdminFieldRow label="Membros">{server.memberCount}</AdminFieldRow>
            <AdminFieldRow label="Canais">{server.channelCount}</AdminFieldRow>
            <AdminFieldRow label="Última mensagem">{server.lastMessageAt ? formatWhen(new Date(server.lastMessageAt).toISOString()) : '-'}</AdminFieldRow>
          </AdminFields>
        </AdminSection>
      )}

      {tab === 'members' && (
        <AdminSection title="Membros" description="Quem participa do servidor. Você consulta e administra sem entrar nele.">
          <ul className="flex flex-col divide-y divide-border-divider">
            {members.map((m) => (
              <li key={m.user.id} className="flex items-center gap-3 py-2.5">
                <Avatar id={m.user.id} name={m.user.displayName} avatar={m.user.avatar} avatarColor={m.user.avatarColor} size={32} />
                <AppLink to={`/admin/users/${m.user.id}`} className="min-w-0 flex-1 truncate text-label text-text-primary hover:underline">
                  {m.user.displayName} <span className="text-text-muted">@{m.user.username}</span>
                </AppLink>
                {m.isOwner
                  ? <span className="text-caption text-accent-text">dono</span>
                  : <Button type="button" variant="ghost" size="xs" onClick={() => setDialog({ owner: m })}>Atribuir dono</Button>}
              </li>
            ))}
          </ul>
          {loadMoreError && <p role="alert" className="text-center text-caption text-red-text">Não foi possível carregar mais membros.</p>}
          {nextCursor && (
            <Button type="button" variant="ghost" size="sm" className="self-center" disabled={loadingMore} onClick={() => void loadMoreMembers()}>
              {loadingMore ? 'Carregando…' : loadMoreError ? 'Tentar de novo' : 'Carregar mais'}
            </Button>
          )}
        </AdminSection>
      )}

      {tab === 'channels' && (
        <AdminSection title="Canais" description="Os canais do servidor, na ordem em que aparecem.">
          <ul className="flex flex-col divide-y divide-border-divider">
            {detail.channels.map((channel) => (
              <li key={channel.id} className="flex items-center gap-2 py-2 text-label text-text-primary">
                {channel.type === 'voice' ? <SpeakerHighIcon size={18} className="flex-none text-text-muted" aria-hidden /> : <HashIcon size={18} className="flex-none text-text-muted" aria-hidden />}
                <span className="min-w-0 flex-1 truncate">{channel.name}</span>
                <span className="text-caption text-text-muted">{channel.type === 'voice' ? 'Voz' : 'Texto'}</span>
              </li>
            ))}
          </ul>
        </AdminSection>
      )}

      {tab === 'moderation' && (
        <>
          <AdminSection title="Acesso ao servidor" description="O que a conta consegue fazer na instância. Toda ação pede um motivo e fica registrada.">
            {suspended ? (
              <AdminActionRow title="Servidor suspenso" description={`Motivo: “${server.statusReason}”. Ninguém lê, escreve, baixa mídia ou entra em chamada.`}>
                <Button type="button" size="sm" onClick={() => setDialog('reactivate')}>Reativar servidor</Button>
              </AdminActionRow>
            ) : (
              <AdminActionRow
                title="Suspender o servidor"
                description="Os membros continuam vendo o servidor na lista, mas ninguém lê, escreve, baixa mídia ou entra em chamada. Chamadas em andamento são encerradas."
              >
                <Button type="button" size="sm" variant="secondary" onClick={() => setDialog('suspend')}>Suspender servidor</Button>
              </AdminActionRow>
            )}
          </AdminSection>
          <AdminSection danger title="Zona de perigo" description="Ações que não têm volta.">
            <AdminActionRow title="Excluir o servidor" description="Definitivo: apaga o servidor, os canais, as mensagens e os arquivos. Não há como desfazer.">
              <Button type="button" size="sm" variant="destructive" onClick={() => setDialog('delete')}>Excluir servidor</Button>
            </AdminActionRow>
          </AdminSection>
        </>
      )}

      {tab === 'history' && <ServerHistory id={server.id} revision={detail.history[0]?.id ?? ''} />}

      <ReasonDialog open={dialog === 'suspend'} onOpenChange={(o) => !o && setDialog(null)} title="Suspender servidor"
        description="Os membros continuam vendo o servidor na lista, mas ninguém lê, escreve, baixa mídia ou entra em chamada. Chamadas em andamento são encerradas."
        confirmLabel="Suspender" destructive onSubmit={(reason) => mutate(() => suspendServer(server.id, reason))} />
      <ReasonDialog open={dialog === 'reactivate'} onOpenChange={(o) => !o && setDialog(null)} title="Reativar servidor"
        description="O acesso dos membros é restaurado." confirmLabel="Reativar servidor" onSubmit={(reason) => mutate(() => reactivateServer(server.id, reason))} />
      <ReasonDialog open={dialog === 'delete'} onOpenChange={(o) => !o && setDialog(null)} title="Excluir servidor"
        description="Definitivo: apaga o servidor, os canais, as mensagens e os arquivos. Não há como desfazer." confirmLabel="Excluir para sempre" destructive
        confirmText={server.name.trim() || server.id} onSubmit={async (reason, confirm) => { await deleteServer(server.id, reason, confirm); setDeleted(true); }} />
      <ReasonDialog open={ownerDialog !== null} onOpenChange={(o) => !o && setDialog(null)} title="Atribuir dono"
        description={ownerDialog
          ? `${server.ownerUsername ? `Dono atual: @${server.ownerUsername}.` : 'O servidor está sem dono.'} Novo dono: @${ownerDialog.user.username}. Quem era dono passa a membro. Você não entra no servidor.`
          : ''}
        confirmLabel="Atribuir" onSubmit={(reason) => (ownerDialog ? mutate(() => assignServerOwner(server.id, ownerDialog.user.id, reason)) : Promise.resolve())} />
    </div>
  );
}
