import { useTranslation } from 'react-i18next';
import { Avatar } from '@/shared/Avatar';
import { Button } from '@/shared/ui/primitives/button';
import { useRoom } from '@/state/RoomContext';
import { ServerIcon } from '@/shared/ui/ServerIcon';
import type { ProfileDetails } from '@/shared/api/api';
import { UserStatusDot } from '@/features/status/UserStatus';
import { rememberProfilePreview } from './profileCache';

const ROW = 'flex w-full items-center gap-3 rounded-md px-2.5 py-2 text-left transition-colors hover:bg-fill-hover focus-ring';

/** Says how much of a capped list is shown, when it is not all of it. */
function Truncated({ shown, total }: { shown: number; total: number }) {
  if (total <= shown) return null;
  return <p className="px-2.5 pt-2 text-caption text-text-muted">{`Mostrando ${shown} de ${total}.`}</p>;
}

export function ProfileSidebar({ status, details, onRetry, onOpenProfile, onOpenServer }: {
  status: 'loading' | 'ready' | 'error';
  details: ProfileDetails | null;
  onRetry: () => void;
  onOpenProfile: (userId: string) => void;
  onOpenServer: (serverId: string) => void;
}) {
  const { t: translateUi } = useTranslation('profile');
  const { onlineUserIds } = useRoom('onlineUserIds');
  const friends = details?.mutualFriends;
  const servers = details?.mutualServers;

  let mutualsFallback;
  if (status === 'error') {
    mutualsFallback = (
      <div className="flex flex-col items-center gap-3 py-10 text-center">
        <p className="text-label text-text-muted">{translateUi('youCouldnTCarryWhatYouHaveInCommon')}</p>
        <Button type="button" variant="secondary" size="sm" onClick={onRetry}>{translateUi('tryAgain')}</Button>
      </div>
    );
  } else if (!details) {
    mutualsFallback = (
      <div aria-hidden className="flex flex-col gap-1">
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex items-center gap-3 px-2.5 py-2">
            <span className="size-10 flex-none animate-pulse rounded-full bg-fill-hover" />
            <span className="h-3.5 w-32 animate-pulse rounded-sm bg-fill-hover" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <section aria-label={translateUi('inCommon')} aria-busy={status === 'loading'} className="scrollbar-none min-h-0 p-4 md:flex-1 md:overflow-y-auto md:overscroll-contain md:p-5">
      <h2 className="mb-4 border-b border-border pb-3 text-body font-semibold text-text-primary">{translateUi('inCommon')}</h2>
      {mutualsFallback ?? (
        <div className="flex flex-col gap-5">
          <section className="flex flex-col gap-0.5">
            <h3 className="px-2.5 pb-1 text-caption font-semibold text-text-muted">{translateUi('commonServers')}</h3>
            {servers!.items.length === 0 ? (
              <p className="px-2.5 py-2 text-label text-text-muted">{translateUi('noCommonServer')}</p>
            ) : (
              <ul className="flex flex-col gap-0.5">
                {servers!.items.map((server) => (
                  <li key={server.id}>
                    <button type="button" onClick={() => onOpenServer(server.id)} className={ROW}>
                      <ServerIcon id={server.id} name={server.name} icon={server.icon} size={40} active />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-label font-semibold text-text-primary">{server.name}</span>
                        <span className="block truncate text-caption text-text-muted">{server.memberCount === 1 ? translateUi('membercountMember', { memberCount: server.memberCount }) : translateUi('membercountMembers', { memberCount: server.memberCount })}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <Truncated shown={servers!.items.length} total={servers!.total} />
          </section>
          <section className="flex flex-col gap-0.5">
            <h3 className="px-2.5 pb-1 text-caption font-semibold text-text-muted">{translateUi('mutualFriends')}</h3>
            {friends!.items.length === 0 ? (
              <p className="px-2.5 py-2 text-label text-text-muted">{translateUi('noMutualFriends')}</p>
            ) : (
              <ul className="flex flex-col gap-0.5">
                {friends!.items.map((friend) => {
                  const online = onlineUserIds.has(friend.id);
                  return (
                    <li key={friend.id}>
                      <button type="button" onClick={() => { rememberProfilePreview(friend); onOpenProfile(friend.id); }} className={ROW}>
                        <span className="relative flex-none">
                          <Avatar id={friend.id} name={friend.displayName} avatar={friend.avatar} avatarColor={friend.avatarColor} size={40} />
                          <UserStatusDot userId={friend.id} className="absolute -bottom-0.5 -right-0.5 size-3.5 border-2 text-bg-modal" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-label font-semibold text-text-primary">{friend.displayName}</span>
                          <span className="block truncate text-caption text-text-muted">@{friend.username}{online ? ' · online' : ''}</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            <Truncated shown={friends!.items.length} total={friends!.total} />
          </section>
        </div>
      )}
    </section>
  );
}
