import { i18n as uiI18n } from '@/shared/i18n';
import { useTranslation } from 'react-i18next';
import { UsersIcon } from '@/shared/ui/icons';
import { useState } from 'react';

import { ServerIcon } from '@/shared/ui/ServerIcon';
import { useNavigate } from 'react-router';
import { ROUTES } from '@/shared/lib/routes';
import { Button } from '@/shared/ui/primitives/button';
import { acceptInvitation, ApiError, declineInvitation, revokeInvitation } from '@/shared/api/api';
import { useRoom, useRoomState } from '@/state/RoomContext';
import type { InvitationCard, InvitationStatus } from '@/shared/types/protocol';
import { ERROR_CODES } from '@/shared/api/errorCodes';
import { plural } from '@/shared/lib/plural';

function getInviteStatus(translate = uiI18n.getFixedT(null, 'chat')) {
  return {
    accepted: 'Aceito',
    declined: 'Recusado',
    revoked: translate('optionCancelled'),
    expired: 'Expirado',
  } as const;
}

type LocalOutcome = 'server_full' | null;


export function InviteCard({ invitation }: { invitation: InvitationCard | null | undefined }) {
  const { t: translateUi } = useTranslation('chat');
  if (!invitation) {
    return (
      <div className="mt-1 max-w-[380px] rounded-lg border border-border bg-fill-subtle px-4 py-3 text-label text-text-muted">
        {translateUi('invitationUnavailableTheServerNoLongerExists')}
      </div>
    );
  }
  return <LiveInviteCard invitation={invitation} />;
}

function LiveInviteCard({ invitation }: { invitation: InvitationCard }) {
  const { t: translateUi } = useTranslation('chat');
  const { servers } = useRoom('servers');
  const state = useRoomState('me');
  const navigate = useNavigate();
  const [busy, setBusy] = useState<'accept' | 'decline' | 'revoke' | null>(null);
  const [outcome, setOutcome] = useState<LocalOutcome>(null);
  const [error, setError] = useState<string | null>(null);

  const myId = state.me.userId;
  const isInvitee = invitation.inviteeId === myId;
  const isInviter = invitation.inviterId === myId;
  const status: InvitationStatus = invitation.status;
  const isMember = servers.some((s) => s.id === invitation.serverId);
  const canRevoke = isInviter;

  async function run(kind: 'accept' | 'decline' | 'revoke', action: (id: string) => Promise<unknown>) {
    setBusy(kind);
    setError(null);
    try {
      await action(invitation.id);
      // the card itself updates from the server's `invitation-updated`
    } catch (err) {
      if (err instanceof ApiError && err.code === ERROR_CODES.server_full) setOutcome('server_full');
      else if (err instanceof ApiError && err.code === ERROR_CODES.quota_exceeded) setError(translateUi('youAlreadyParticipateInTheMaximumNumberOfServersAllowed'));
      else setError(translateUi('unableToCompleteActionTryAgain'));
    }
    setBusy(null);
  }

  let footer: React.ReactNode;
  if (status === 'pending' && outcome === 'server_full') {
    footer = <p className="text-label text-text-muted">{translateUi('limitHitTheServerIsFull')}</p>;
  } else if (status === 'pending' && isInvitee && isMember) {
    footer = <p className="text-label text-text-muted">{translateUi('youReAlreadyOnThisServer')}</p>;
  } else if (status === 'pending' && isInvitee) {
    footer = (
      <div className="flex gap-2">
        <Button type="button" size="sm" disabled={busy !== null} onClick={() => run('accept', acceptInvitation)}>
          {busy === 'accept' ? 'Aceitando…' : translateUi('joinServer')}
        </Button>
        <Button type="button" size="sm" variant="secondary" disabled={busy !== null} onClick={() => run('decline', declineInvitation)}>
          {translateUi('refuse')}
        </Button>
      </div>
    );
  } else if (status === 'pending') {
    footer = (
      <div className="flex items-center gap-2">
        <span className="text-label text-text-muted">{translateUi('awaitingResponse')}</span>
        {canRevoke && (
          <Button type="button" size="xs" variant="ghost" disabled={busy !== null} onClick={() => run('revoke', revokeInvitation)}>
            {translateUi('repeal')}
          </Button>
        )}
      </div>
    );
  } else if (status === 'accepted' && isMember) {
    footer = (
      <Button type="button" size="sm" variant="secondary" onClick={() => navigate(ROUTES.server(invitation.serverId))}>
        {translateUi('openServer')}
      </Button>
    );
  } else {
    footer = <p className="text-label font-medium text-text-muted">{getInviteStatus(translateUi)[status]}</p>;
  }

  return (
    <div className="mt-1 max-w-[380px] rounded-lg border border-border bg-fill-subtle p-3" data-invite-status={status}>
      <p className="mb-2 text-caption uppercase tracking-wide text-text-muted">{translateUi('invitationToServer')}</p>
      <div className="mb-3 flex items-center gap-3">
        <ServerIcon id={invitation.serverId} name={invitation.serverName} icon={invitation.serverIcon} size={44} active />
        <div className="min-w-0">
          <p className="truncate text-body font-medium text-text-primary">{invitation.serverName}</p>
          <p className="flex items-center gap-1 text-caption text-text-muted">
            <UsersIcon size={12} />
            {plural(invitation.memberCount, translateUi('membercountMember', { memberCount: invitation.memberCount }), translateUi('membercountMembers', { memberCount: invitation.memberCount }), translateUi('membercountMembers', { memberCount: invitation.memberCount }))}
          </p>
        </div>
      </div>
      {status === 'pending' && isInvitee && !isMember && outcome !== 'server_full' && (
        <p className="mb-2 text-caption text-text-muted">{translateUi('whenYouEnterYouWillSeeTheServerHistory')}</p>
      )}
      {footer}
      {error && <p role="alert" className="mt-2 text-caption text-red-text">{error}</p>}
    </div>
  );
}
