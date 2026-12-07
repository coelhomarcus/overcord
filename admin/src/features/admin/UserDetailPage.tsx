import { useTranslation } from 'react-i18next';
import { useCallback, useState } from 'react';
import { useParams } from 'react-router';
import { Avatar } from '@/shared/Avatar';
import { Button } from '@/shared/ui/primitives/button';
import { formatFileSize } from '@/shared/lib/formatBytes';
import { useCursorList } from '@/shared/hooks/useCursorList';
import { changeAdminRole, deleteUser, fetchAdminUser, fetchAudit, reactivateUser, requestAdminAccountCode, requestAdminRoleCode, revokeUserSessions, suspendUser } from './adminApi';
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

type Dialog = 'suspend' | 'reactivate' | 'revoke' | 'delete' | 'grant-admin' | 'revoke-admin' | null;

const TABS = ['overview', 'preview', 'servers', 'turbo', 'moderation', 'history'] as const;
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
  const { t: translateUi } = useTranslation('accounts');
  const fetchPage = useCallback((cursor: string | null) => fetchAudit({ targetType: 'user', targetId: id }, cursor), [id]);
  const list = useCursorList(fetchPage, id, { getKey: (row) => row.id, revision });
  return (
    <AdminSection title={translateUi('fullHistory')} description={translateUi('everythingTheAdministrationHasRecordedOnThisAccountFromTheMost')}>
      <ListChrome list={list} empty={{ title: translateUi('noRegisteredActionOnThisAccount'), compact: true }} skeleton={<AuditListSkeleton />}><AuditList items={list.items} /></ListChrome>
    </AdminSection>
  );
}

function UserDetail({ id, viewerId }: { id: string; viewerId: string }) {
  const { t: translateUi } = useTranslation('accounts');
  const back = useAdminBack('/admin/users');
  const { filters } = useAdminQuery(QUERY);
  const tab = filters.tab as Tab;
  const { data: detail, status, refresh, mutate, refreshing, refreshFailed, reload } = useAdminDetail(id, fetchAdminUser);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [deleted, setDeleted] = useState(false);

  if (deleted) return <p className="py-8 text-center text-label text-text-muted">{translateUi('excludedAccount')} <AdminTextLink to={back}>{translateUi('backToList')}</AdminTextLink></p>;
  if (!detail) return <DetailStatusView status={status} missing={translateUi('accountNotFound')} failed={translateUi('couldNotLoadAccount')} backTo={back} backLabel={translateUi('back')} onRetry={reload} />;

  const { user, servers, storage, turbo } = detail;
  const isSelf = user.id === viewerId;
  const suspended = user.status === 'suspended';
  const isAdmin = user.role === 'admin';
  // another administrator: suspending or deleting them asks for the password and an emailed code
  const adminTarget = isAdmin && !isSelf;
  const adminTargetNote = adminTarget ? translateUi('asThisAccountBelongsToAnotherAdministratorConfirmWithYourPassword') : '';
  // revoking your own sessions ends this very session: the re-read would fail, and that is the expected outcome
  const revokeSessions = async (reason: string) => {
    if (!isSelf) return mutate(() => revokeUserSessions(user.id, reason));
    await revokeUserSessions(user.id, reason);
    reportAdminSessionEnded();
  };

  return (
    <div className="flex flex-col gap-6">
      <AdminBackLink to={back} state={RESTORE_LIST}>{translateUi('users')}</AdminBackLink>
      {refreshFailed && <RefreshFailedNotice refreshing={refreshing} onRetry={() => void refresh()} />}

      <AdminEntityHeader
        avatar={<Avatar id={user.id} name={user.displayName} avatar={user.avatar} poster={user.avatarPoster} avatarColor={user.avatarColor} size={72} />}
        title={user.displayName}
        subtitle={`@${user.username}`}
        id={user.id}
        badges={<>
          <Badge value={user.role} /><Badge value={user.status} />
        </>}
      />

      <AdminDetailTabs<Tab>
        label={translateUi('accountSections')}
        active={tab}
        defaultTab="overview"
        tabs={[
          { id: 'overview', label: translateUi('summary') },
          { id: 'preview', label: translateUi('profilePreview') },
          { id: 'servers', label: translateUi('serversLength', { length: servers.length }) },
          ...(turbo ? [{ id: 'turbo' as const, label: 'Turbo' }] : []),
          { id: 'moderation', label: translateUi('moderation') },
          { id: 'history', label: translateUi('history') },
        ]}
      />

      {tab === 'overview' && (
        <AdminSection title={translateUi('account')}>
          <AdminFields>
            <AdminFieldRow label={translateUi('email')}>{user.email ?? '-'}</AdminFieldRow>
            <AdminFieldRow label={translateUi('createdIn')}>{formatWhen(user.createdAt)}</AdminFieldRow>
            <AdminFieldRow label={translateUi('lastTimeOnline')}>{user.online ? translateUi('onlineNow') : formatWhen(user.lastSeenAt)}</AdminFieldRow>
            <AdminFieldRow label={translateUi('status')}>
              {suspended ? translateUi('suspendedValue1Statusreason', { value1: formatWhen(user.statusChangedAt), statusReason: user.statusReason }) : 'Ativa'}
            </AdminFieldRow>
            <AdminFieldRow label={translateUi('role')}>{isAdmin ? 'Administradora' : translateUi('commonAccount')}</AdminFieldRow>
            <AdminFieldRow label={translateUi('attributableStorage')}>{translateUi('value1OnFilesFileS', { value1: formatFileSize(storage.bytes), files: storage.files })}</AdminFieldRow>
            <AdminFieldRow label={translateUi('servers')}>
              {servers.length === 0 ? translateUi('thisAccountHasNotJoinedAnyServers') : <AdminTextLink to={{ search: '?tab=servers' }}>{translateUi('seeLengthServerS', { length: servers.length })}</AdminTextLink>}
            </AdminFieldRow>
            {turbo && (
              <AdminFieldRow label="Turbo">
                <span className="inline-flex flex-wrap items-center gap-2">
                  {turbo.until ? translateUi('activeUntilValue1', { value1: formatWhen(turbo.until) }) : 'Sem Turbo'}
                  <AdminTextLink to={{ search: '?tab=turbo' }}>{translateUi('manageTurbo')}</AdminTextLink>
                </span>
              </AdminFieldRow>
            )}
            <AdminFieldRow label={translateUi('profile')}><AdminTextLink to={{ search: '?tab=preview' }}>{translateUi('viewProfilePreview')}</AdminTextLink></AdminFieldRow>
            <AdminFieldRow label={translateUi('history')}><AdminTextLink to={{ search: '?tab=history' }}>{translateUi('viewRegisteredActionsOnThisAccount')}</AdminTextLink></AdminFieldRow>
          </AdminFields>
        </AdminSection>
      )}

      {tab === 'preview' && <UserProfileSections userId={user.id} />}

      {tab === 'servers' && (
        <AdminSection title={translateUi('servers')} description={translateUi('theServersTheAccountParticipatesInAndIfItOwnsEach')}>
          {servers.length === 0 ? <EmptyState size="compact" title={translateUi('noServersJoined')} /> : (
            <ul className="flex flex-col divide-y divide-border-divider">
              {servers.map((g) => (
                <li key={g.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5">
                  <AppLink to={`/admin/servers/${g.id}`} className="min-w-0 flex-1 basis-48 truncate text-body text-text-primary hover:underline">{g.name || translateUi('unnamedServer')}</AppLink>
                  <span className="text-caption text-text-muted">{g.isOwner ? translateUi('serverOwner') : translateUi('member')}</span>
                  <Badge value={g.status} />
                </li>
              ))}
            </ul>
          )}
        </AdminSection>
      )}

      {tab === 'turbo' && turbo && <UserTurboSection userId={user.id} username={user.username} turbo={turbo} mutate={mutate} />}

      {tab === 'moderation' && (
        <>
          <AdminSection title={translateUi('access')} description={translateUi('whatTheAccountCanDoInTheInstanceEveryActionAsks')}>
            <div className="flex flex-col divide-y divide-border-divider">
              {suspended ? (
                <AdminActionRow title={translateUi('accountSuspended')} description={translateUi('suspendedOnValue1StatusreasonCanTGetIn', { value1: formatWhen(user.statusChangedAt), statusReason: user.statusReason })}>
                  <Button type="button" size="sm" onClick={() => setDialog('reactivate')}>{translateUi('reactivateAccount')}</Button>
                </AdminActionRow>
              ) : (
                <AdminActionRow
                  title={translateUi('suspendAccount')}
                  description={translateUi('theAccountLosesTheSessionNowAndCanTGetIn')}
                  note={isSelf ? translateUi('youCanTSuspendYourOwnAccount') : undefined}
                >
                  <Button type="button" size="sm" variant="secondary" disabled={isSelf} onClick={() => setDialog('suspend')}>{translateUi('suspend')}</Button>
                </AdminActionRow>
              )}
              <AdminActionRow
                title={translateUi('closeSessions')}
                description={translateUi('disconnectsTheAccountOfAllDevicesItRemainsActiveAndCan')}
                note={isSelf ? translateUi('thisClosesYourOwnSessionYouWillNeedToEnterAgain') : undefined}
              >
                <Button type="button" size="sm" variant="secondary" onClick={() => setDialog('revoke')}>{translateUi('repealSessions')}</Button>
              </AdminActionRow>
            </div>
          </AdminSection>

          <AdminSection title={translateUi('administration')} description={translateUi('whoCanSeeAndOperateTheWholeInstanceUsersServersComplaints')}>
            {isAdmin ? (
              <AdminActionRow
                title={translateUi('thisAccountIsAdministrator')}
                description={translateUi('removingThePaperMakesItACommonAccountTheLastActive')}
                note={isSelf ? translateUi('youCanTRemoveYourOwnAdministration') : undefined}
              >
                <Button type="button" size="sm" variant="secondary" disabled={isSelf} onClick={() => setDialog('revoke-admin')}>{translateUi('removeAdmin')}</Button>
              </AdminActionRow>
            ) : (
              <AdminActionRow
                title={translateUi('grantingAdministration')}
                description={translateUi('doThisOnlyForThoseYouTrustTheAccountStartsTo')}
                note={suspended ? translateUi('onlyAnActiveAccountCanBecomeAnAdministrator') : undefined}
              >
                <Button type="button" size="sm" variant="secondary" disabled={suspended} onClick={() => setDialog('grant-admin')}>{translateUi('grantAdmin')}</Button>
              </AdminActionRow>
            )}
          </AdminSection>

          <AdminSection danger title={translateUi('dangerZone')} description={translateUi('actionsThatHaveNoTurningBack')}>
            <AdminActionRow
              title={translateUi('deleteAccount')}
              description={translateUi('definitiveServersItHasPassToTheOldestMemberServersWithout')}
              note={isSelf ? translateUi('youCanTDeleteYourOwnAccount') : undefined}
            >
              <Button type="button" size="sm" variant="destructive" disabled={isSelf} onClick={() => setDialog('delete')}>{translateUi('deleteAccount2')}</Button>
            </AdminActionRow>
          </AdminSection>
        </>
      )}

      {tab === 'history' && <UserHistory id={user.id} revision={detail.history[0]?.id ?? ''} />}

      <ReasonDialog open={dialog === 'suspend'} onOpenChange={(o) => !o && setDialog(null)} title={translateUi('suspendAccount2')}
        description={translateUi('usernameLosesTheSessionNowAndCannotEnterUntilReactivated', { username: user.username }) + adminTargetNote} confirmLabel={translateUi('suspend')} destructive
        {...(adminTarget ? {
          verification: {
            requestCode: (reason: string, password: string) => requestAdminAccountCode(user.id, 'suspend', reason, password),
            onConfirm: (reason: string, code: string) => mutate(() => suspendUser(user.id, reason, code)),
          },
        } : { onSubmit: (reason: string) => mutate(() => suspendUser(user.id, reason)) })} />
      <ReasonDialog open={dialog === 'reactivate'} onOpenChange={(o) => !o && setDialog(null)} title={translateUi('reactivateAccount')}
        description={translateUi('usernameCanGetBackIn', { username: user.username })} confirmLabel={translateUi('reactivateAccount')}
        onSubmit={(reason) => mutate(() => reactivateUser(user.id, reason))} />
      <ReasonDialog open={dialog === 'revoke'} onOpenChange={(o) => !o && setDialog(null)} title={translateUi('repealSessions')}
        description={translateUi('closesAllSessionsAndConnectionsFromUsernameTheAccountRemainsActive', { username: user.username })} confirmLabel={translateUi('repeal')}
        onSubmit={revokeSessions} />
      {(['grant', 'revoke'] as const).map((roleAction) => <ReasonDialog key={roleAction} open={dialog === `${roleAction}-admin`} onOpenChange={(o) => !o && setDialog(null)}
        title={roleAction === 'grant' ? translateUi('grantingAdministration') : translateUi('removeAdministration')}
        description={roleAction === 'grant' ? translateUi('usernameComesToViewAndOperateTheEntireInstanceUsersServers', { username: user.username }) : translateUi('usernameIsBackToBeingACommonAccountCannotRemoveThe', { username: user.username })}
        confirmLabel={roleAction === 'grant' ? translateUi('grantAdmin') : translateUi('removeAdmin')} destructive={roleAction === 'revoke'} confirmText={user.username}
        verification={{
          requestCode: (reason, password) => requestAdminRoleCode(user.id, roleAction, reason, password),
          onConfirm: (reason, code) => mutate(() => changeAdminRole(user.id, roleAction, reason, code)),
        }} />)}
      <ReasonDialog open={dialog === 'delete'} onOpenChange={(o) => !o && setDialog(null)} title={translateUi('deleteAccount2')}
        description={translateUi('definitiveServersItHasPassToTheOldestMemberServersWithout') + adminTargetNote}
        confirmLabel={translateUi('deleteForever')} destructive confirmText={user.username}
        {...(adminTarget ? {
          verification: {
            requestCode: (reason: string, password: string) => requestAdminAccountCode(user.id, 'delete', reason, password),
            onConfirm: async (reason: string, code: string, confirm: string) => { await deleteUser(user.id, reason, confirm, code); setDeleted(true); },
          },
        } : { onSubmit: async (reason: string, confirm: string) => { await deleteUser(user.id, reason, confirm); setDeleted(true); } })} />
    </div>
  );
}
