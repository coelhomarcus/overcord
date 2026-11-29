import { useCallback, useState } from 'react';
import { useParams } from 'react-router';
import { Avatar } from '@/shared/Avatar';
import { Button } from '@/shared/ui/primitives/button';
import { formatFileSize } from '@/shared/lib/formatBytes';
import { useCursorList } from '@/shared/hooks/useCursorList';
import { changeAdminRole, deleteUser, fetchAdminUser, fetchAudit, grantBadge, reactivateUser, requestAdminAccountCode, requestAdminRoleCode, revokeBadge, revokeUserSessions, suspendUser } from './adminApi';
import { AdminDetailTabs } from './AdminDetailTabs';
import { AdminEntityHeader } from './AdminEntityHeader';
import { AdminActionRow, AdminFieldRow, AdminFields, AdminSection } from './AdminSection';
import { ReasonDialog } from './ReasonDialog';
import { UserProfileSections } from './UserProfileSections';
import { UserTurboSection } from './UserTurboSection';
import { formatWhen } from './adminFormat';
import { AdminTextLink, AuditList, Badge, DetailStatusView, ListChrome, RefreshFailedNotice, AdminBackLink } from './adminUi';
import { RESTORE_LIST, useAdminBack } from './useAdminBack';
import { useAdminDetail } from './useAdminDetail';
import { useAdminQuery } from './useAdminQuery';
import type { QuerySchema } from './useAdminQuery';
import { AppLink } from '@/shared/ui/app-link';
import { AuditListSkeleton } from './AdminSkeletons';
import { EmptyState } from '@/shared/ui/empty-state';
import { reportAdminSessionEnded } from './adminAccess';
import { GRANTABLE_BADGES, BadgeIcon, badgeDescription, badgeName, knownBadges, type BadgeId } from '@/features/badges/badgeCatalog';

type Dialog = 'suspend' | 'reactivate' | 'revoke' | 'delete' | 'grant-admin' | 'revoke-admin' | { badge: BadgeId; action: 'grant' | 'revoke' } | null;

const TABS = ['overview', 'preview', 'connections', 'servers', 'badges', 'turbo', 'moderation', 'history'] as const;
type Tab = (typeof TABS)[number];
const QUERY: QuerySchema<'tab'> = { tab: { default: 'overview', allowed: TABS } };

/** Keyed by id: opening another account starts from a clean slate (dialogs,
 * the "deleted" flag), not from the previous account's leftovers. */
export function UserDetailPage({ viewerId }: { viewerId: string }) {
  const { id = '' } = useParams();
  return <UserDetail key={id} id={id} viewerId={viewerId} />;
}

/** The whole history of the account, by cursor — not just the few rows the
 * detail payload carries. `revision` re-reads it after something changed. */
function UserHistory({ id, revision }: { id: string; revision: string }) {
  const fetchPage = useCallback((cursor: string | null) => fetchAudit({ targetType: 'user', targetId: id }, cursor), [id]);
  const list = useCursorList(fetchPage, id, { getKey: (row) => row.id, revision });
  return (
    <AdminSection title="Histórico completo" description="Tudo o que a administração registrou sobre esta conta, da ação mais recente à mais antiga.">
      <ListChrome list={list} empty={{ title: 'Nenhuma ação registrada sobre esta conta', compact: true }} skeleton={<AuditListSkeleton />}><AuditList items={list.items} /></ListChrome>
    </AdminSection>
  );
}

function UserDetail({ id, viewerId }: { id: string; viewerId: string }) {
  const back = useAdminBack('/admin/users');
  const { filters } = useAdminQuery(QUERY);
  const tab = filters.tab as Tab;
  const { data: detail, status, refresh, mutate, refreshing, refreshFailed, reload } = useAdminDetail(id, fetchAdminUser);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [deleted, setDeleted] = useState(false);

  if (deleted) return <p className="py-8 text-center text-label text-text-muted">Conta excluída. <AdminTextLink to={back}>Voltar à lista</AdminTextLink></p>;
  if (!detail) return <DetailStatusView status={status} missing="Conta não encontrada." failed="Não foi possível carregar a conta." backTo={back} backLabel="Voltar" onRetry={reload} />;

  const { user, servers, storage, turbo } = detail;
  const isSelf = user.id === viewerId;
  const suspended = user.status === 'suspended';
  const isAdmin = user.role === 'admin';
  // another administrator: suspending or deleting them asks for the password and an emailed code
  const adminTarget = isAdmin && !isSelf;
  const adminTargetNote = adminTarget ? ` Como esta conta é de outro administrador, confirme com sua senha e um código enviado ao seu e-mail.` : '';
  const badges = knownBadges(detail.badges);
  const badgeDialog = dialog && typeof dialog === 'object' ? dialog : null;
  // revoking your own sessions ends this very session: the re-read would fail, and that is the expected outcome
  const revokeSessions = async (reason: string) => {
    if (!isSelf) return mutate(() => revokeUserSessions(user.id, reason));
    await revokeUserSessions(user.id, reason);
    reportAdminSessionEnded();
  };

  return (
    <div className="flex flex-col gap-6">
      <AdminBackLink to={back} state={RESTORE_LIST}>Usuários</AdminBackLink>
      {refreshFailed && <RefreshFailedNotice refreshing={refreshing} onRetry={() => void refresh()} />}

      <AdminEntityHeader
        avatar={<Avatar id={user.id} name={user.displayName} avatar={user.avatar} poster={user.avatarPoster} avatarColor={user.avatarColor} size={72} />}
        title={user.displayName}
        subtitle={`@${user.username}`}
        id={user.id}
        badges={<>
          {badges.map((badge) => <BadgeIcon key={badge.id} id={badge.id} size={22} title={badgeName(badge.id)} />)}
          <Badge value={user.role} /><Badge value={user.status} />
        </>}
      />

      <AdminDetailTabs<Tab>
        label="Seções da conta"
        active={tab}
        defaultTab="overview"
        tabs={[
          { id: 'overview', label: 'Resumo' },
          { id: 'preview', label: 'Prévia do perfil' },
          { id: 'connections', label: 'Conexões' },
          { id: 'servers', label: `Servidores (${servers.length})` },
          { id: 'badges', label: `Insígnias (${badges.length})` },
          ...(turbo ? [{ id: 'turbo' as const, label: 'Turbo' }] : []),
          { id: 'moderation', label: 'Moderação' },
          { id: 'history', label: 'Histórico' },
        ]}
      />

      {tab === 'overview' && (
        <AdminSection title="Conta">
          <AdminFields>
            <AdminFieldRow label="E-mail">{user.email ?? '-'}</AdminFieldRow>
            <AdminFieldRow label="Criada em">{formatWhen(user.createdAt)}</AdminFieldRow>
            <AdminFieldRow label="Última vez online">{user.online ? 'Online agora' : formatWhen(user.lastSeenAt)}</AdminFieldRow>
            <AdminFieldRow label="Situação">
              {suspended ? `Suspensa em ${formatWhen(user.statusChangedAt)}: “${user.statusReason}”` : 'Ativa'}
            </AdminFieldRow>
            <AdminFieldRow label="Papel">{isAdmin ? 'Administradora' : 'Conta comum'}</AdminFieldRow>
            <AdminFieldRow label="Armazenamento atribuível">{`${formatFileSize(storage.bytes)} em ${storage.files} arquivo(s)`}</AdminFieldRow>
            <AdminFieldRow label="Servidores">
              {servers.length === 0 ? 'Não participa de nenhum servidor.' : <AdminTextLink to={{ search: '?tab=servers' }}>{`Ver os ${servers.length} servidor(es)`}</AdminTextLink>}
            </AdminFieldRow>
            <AdminFieldRow label="Insígnias">
              <span className="inline-flex flex-wrap items-center gap-2">
                {badges.length === 0 ? 'Nenhuma' : badges.map((badge) => badgeName(badge.id)).join(', ')}
                <AdminTextLink to={{ search: '?tab=badges' }}>Gerenciar insígnias</AdminTextLink>
              </span>
            </AdminFieldRow>
            {turbo && (
              <AdminFieldRow label="Turbo">
                <span className="inline-flex flex-wrap items-center gap-2">
                  {turbo.until ? `Ativo até ${formatWhen(turbo.until)}` : 'Sem Turbo'}
                  <AdminTextLink to={{ search: '?tab=turbo' }}>Gerenciar Turbo</AdminTextLink>
                </span>
              </AdminFieldRow>
            )}
            <AdminFieldRow label="Perfil"><AdminTextLink to={{ search: '?tab=preview' }}>Ver o perfil como os outros veem</AdminTextLink></AdminFieldRow>
            <AdminFieldRow label="Conexões"><AdminTextLink to={{ search: '?tab=connections' }}>Ver conexões e sincronizações</AdminTextLink></AdminFieldRow>
            <AdminFieldRow label="Histórico"><AdminTextLink to={{ search: '?tab=history' }}>Ver ações registradas sobre esta conta</AdminTextLink></AdminFieldRow>
          </AdminFields>
        </AdminSection>
      )}

      {(tab === 'preview' || tab === 'connections') && <UserProfileSections userId={user.id} username={user.username} tab={tab} />}

      {tab === 'servers' && (
        <AdminSection title="Servidores" description="Os servidores de que a conta participa e se ela é dona de cada um.">
          {servers.length === 0 ? <EmptyState size="compact" title="Não participa de nenhum servidor" /> : (
            <ul className="flex flex-col divide-y divide-border-divider">
              {servers.map((g) => (
                <li key={g.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5">
                  <AppLink to={`/admin/servers/${g.id}`} className="min-w-0 flex-1 basis-48 truncate text-body text-text-primary hover:underline">{g.name || 'Servidor sem nome'}</AppLink>
                  <span className="text-caption text-text-muted">{g.isOwner ? 'Dona do servidor' : 'Membro'}</span>
                  <Badge value={g.status} />
                </li>
              ))}
            </ul>
          )}
        </AdminSection>
      )}

      {tab === 'badges' && (
        <AdminSection title="Insígnias" description="As insígnias aparecem no perfil da conta. Conceder ou remover fica registrado no histórico.">
          <div className="flex flex-col divide-y divide-border-divider">
            {GRANTABLE_BADGES.map(({ id: badgeId }) => {
              const held = badges.find((badge) => badge.id === badgeId);
              return (
                <AdminActionRow
                  key={badgeId}
                  icon={<BadgeIcon id={badgeId} size={28} />}
                  title={badgeName(badgeId)}
                  description={badgeDescription(badgeId)}
                  note={held
                    ? `Concedida em ${formatWhen(held.grantedAt)} (${held.source === 'automatic' ? 'automaticamente' : 'por um administrador'})`
                    : 'A conta não tem esta insígnia.'}
                >
                  {held
                    ? <Button type="button" size="sm" variant="secondary" onClick={() => setDialog({ badge: badgeId, action: 'revoke' })}>Remover</Button>
                    : <Button type="button" size="sm" onClick={() => setDialog({ badge: badgeId, action: 'grant' })}>Conceder</Button>}
                </AdminActionRow>
              );
            })}
          </div>
        </AdminSection>
      )}

      {tab === 'turbo' && turbo && <UserTurboSection userId={user.id} username={user.username} turbo={turbo} mutate={mutate} />}

      {tab === 'moderation' && (
        <>
          <AdminSection title="Acesso" description="O que a conta consegue fazer na instância. Toda ação pede um motivo e fica registrada.">
            <div className="flex flex-col divide-y divide-border-divider">
              {suspended ? (
                <AdminActionRow title="Conta suspensa" description={`Suspensa em ${formatWhen(user.statusChangedAt)}: “${user.statusReason}”. Não consegue entrar.`}>
                  <Button type="button" size="sm" onClick={() => setDialog('reactivate')}>Reativar conta</Button>
                </AdminActionRow>
              ) : (
                <AdminActionRow
                  title="Suspender a conta"
                  description="A conta perde a sessão agora e não consegue entrar até ser reativada."
                  note={isSelf ? 'Você não pode suspender a própria conta.' : undefined}
                >
                  <Button type="button" size="sm" variant="secondary" disabled={isSelf} onClick={() => setDialog('suspend')}>Suspender</Button>
                </AdminActionRow>
              )}
              <AdminActionRow
                title="Encerrar sessões"
                description="Desconecta a conta de todos os dispositivos. Ela continua ativa e pode entrar de novo."
                note={isSelf ? 'Isso encerra a sua própria sessão: você precisará entrar de novo.' : undefined}
              >
                <Button type="button" size="sm" variant="secondary" onClick={() => setDialog('revoke')}>Revogar sessões</Button>
              </AdminActionRow>
            </div>
          </AdminSection>

          <AdminSection title="Administração" description="Quem pode ver e operar toda a instância: usuários, servidores, denúncias e auditoria.">
            {isAdmin ? (
              <AdminActionRow
                title="Esta conta é administradora"
                description="Remover o papel a torna uma conta comum. O último administrador ativo não pode ser removido."
                note={isSelf ? 'Você não pode remover a própria administração.' : undefined}
              >
                <Button type="button" size="sm" variant="secondary" disabled={isSelf} onClick={() => setDialog('revoke-admin')}>Remover admin</Button>
              </AdminActionRow>
            ) : (
              <AdminActionRow
                title="Conceder administração"
                description="Faça isso só para quem você confia: a conta passa a operar toda a instância."
                note={suspended ? 'Só uma conta ativa pode virar administradora.' : undefined}
              >
                <Button type="button" size="sm" variant="secondary" disabled={suspended} onClick={() => setDialog('grant-admin')}>Conceder admin</Button>
              </AdminActionRow>
            )}
          </AdminSection>

          <AdminSection danger title="Zona de perigo" description="Ações que não têm volta.">
            <AdminActionRow
              title="Excluir a conta"
              description="Definitivo. Servidores que ela possui passam ao membro mais antigo; servidores sem outros membros são apagados. As mensagens já enviadas continuam no histórico."
              note={isSelf ? 'Você não pode excluir a própria conta.' : undefined}
            >
              <Button type="button" size="sm" variant="destructive" disabled={isSelf} onClick={() => setDialog('delete')}>Excluir conta</Button>
            </AdminActionRow>
          </AdminSection>
        </>
      )}

      {tab === 'history' && <UserHistory id={user.id} revision={detail.history[0]?.id ?? ''} />}

      <ReasonDialog open={dialog === 'suspend'} onOpenChange={(o) => !o && setDialog(null)} title="Suspender conta"
        description={`@${user.username} perde a sessão agora e não consegue entrar até ser reativada.` + adminTargetNote} confirmLabel="Suspender" destructive
        {...(adminTarget ? {
          verification: {
            requestCode: (reason: string, password: string) => requestAdminAccountCode(user.id, 'suspend', reason, password),
            onConfirm: (reason: string, code: string) => mutate(() => suspendUser(user.id, reason, code)),
          },
        } : { onSubmit: (reason: string) => mutate(() => suspendUser(user.id, reason)) })} />
      <ReasonDialog open={dialog === 'reactivate'} onOpenChange={(o) => !o && setDialog(null)} title="Reativar conta"
        description={`@${user.username} volta a poder entrar.`} confirmLabel="Reativar conta"
        onSubmit={(reason) => mutate(() => reactivateUser(user.id, reason))} />
      <ReasonDialog open={dialog === 'revoke'} onOpenChange={(o) => !o && setDialog(null)} title="Revogar sessões"
        description={`Encerra todas as sessões e conexões de @${user.username}. A conta continua ativa.`} confirmLabel="Revogar"
        onSubmit={revokeSessions} />
      {(['grant', 'revoke'] as const).map((roleAction) => <ReasonDialog key={roleAction} open={dialog === `${roleAction}-admin`} onOpenChange={(o) => !o && setDialog(null)}
        title={roleAction === 'grant' ? 'Conceder administração' : 'Remover administração'}
        description={roleAction === 'grant' ? `@${user.username} passa a ver e operar toda a instância: usuários, servidores, denúncias e auditoria. Faça isso só para quem você confia.` : `@${user.username} volta a ser uma conta comum. Não é possível remover o último administrador ativo.`}
        confirmLabel={roleAction === 'grant' ? 'Conceder admin' : 'Remover admin'} destructive={roleAction === 'revoke'} confirmText={user.username}
        verification={{
          requestCode: (reason, password) => requestAdminRoleCode(user.id, roleAction, reason, password),
          onConfirm: (reason, code) => mutate(() => changeAdminRole(user.id, roleAction, reason, code)),
        }} />)}
      <ReasonDialog open={!!badgeDialog} onOpenChange={(o) => !o && setDialog(null)}
        title={badgeDialog?.action === 'revoke' ? 'Remover insígnia' : 'Conceder insígnia'}
        description={badgeDialog ? (badgeDialog.action === 'revoke' ? `@${user.username} deixa de exibir a insígnia "${badgeName(badgeDialog.badge)}" no perfil.` : `@${user.username} vai exibir a insígnia "${badgeName(badgeDialog.badge)}" no perfil.`) : ''}
        confirmLabel={badgeDialog?.action === 'revoke' ? 'Remover' : 'Conceder'}
        destructive={badgeDialog?.action === 'revoke'}
        onSubmit={(reason) => {
          if (!badgeDialog) return Promise.resolve();
          const { badge, action } = badgeDialog;
          return mutate(() => (action === 'grant' ? grantBadge(user.id, badge, reason) : revokeBadge(user.id, badge, reason)));
        }} />
      <ReasonDialog open={dialog === 'delete'} onOpenChange={(o) => !o && setDialog(null)} title="Excluir conta"
        description={'Definitivo. Servidores que ela possui passam ao membro mais antigo; servidores sem outros membros são apagados. As mensagens já enviadas continuam no histórico.' + adminTargetNote}
        confirmLabel="Excluir para sempre" destructive confirmText={user.username}
        {...(adminTarget ? {
          verification: {
            requestCode: (reason: string, password: string) => requestAdminAccountCode(user.id, 'delete', reason, password),
            onConfirm: async (reason: string, code: string, confirm: string) => { await deleteUser(user.id, reason, confirm, code); setDeleted(true); },
          },
        } : { onSubmit: async (reason: string, confirm: string) => { await deleteUser(user.id, reason, confirm); setDeleted(true); } })} />
    </div>
  );
}
