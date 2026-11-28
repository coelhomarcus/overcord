
import { useRoomState } from '@/state/RoomContext';
import { friendsSection } from '@/shared/lib/routes';
import { AddFriendForm } from './AddFriendForm';
import { CopyUsernameButton } from './CopyUsernameButton';
import { useFriends } from './FriendsContext';
import { ListSectionHeader } from './ListSectionHeader';
import { AppLink } from '@/shared/ui/app-link';
import { plural } from '@/shared/lib/plural';

/** Add by exact @username, plus your own username to share. Discovery is never a
 * catalog: nothing here lists accounts. */
export function AddFriendView() {
  const state = useRoomState('me');
  const { bump, pendingFriendRequestCount } = useFriends();

  return (
    <div className="flex flex-col gap-8">
      <section aria-labelledby="add-title">
        <ListSectionHeader id="add-title" title="Adicionar amigo" />
        <div className="pt-3"><AddFriendForm onSent={bump} autoFocus /></div>
      </section>
      <section aria-labelledby="share-title">
        <ListSectionHeader id="share-title" title="Seu nome de usuário" />
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3">
          <p className="break-all text-body text-text-primary">@{state.me.name}</p>
          <CopyUsernameButton username={state.me.name} />
        </div>
        {pendingFriendRequestCount > 0 && (
          <p className="pt-3 text-label text-text-muted">
            {plural(pendingFriendRequestCount, `Você tem ${pendingFriendRequestCount} solicitação aguardando resposta.`, `Você tem ${pendingFriendRequestCount} solicitações aguardando resposta.`)}{' '}
            <AppLink to={friendsSection('received')} className="underline underline-offset-2">Ver solicitações recebidas</AppLink>
          </p>
        )}
      </section>
    </div>
  );
}
