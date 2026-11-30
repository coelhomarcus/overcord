import type { ReactNode } from 'react';
import { SealCheckIcon } from '@/shared/ui/icons';
import { useRoom, useRoomState } from '@/state/RoomContext';
import { ProfileActions } from './ProfileActions';
import { useRelationship } from './useRelationship';

/** Keep history readable while explaining why sending is unavailable and how to restore access. */
export function DirectComposerGate({ conversationId, children }: { conversationId: string; children: ReactNode }) {
  const { conversations, allUsers } = useRoom('conversations', 'allUsers');
  const state = useRoomState('me');
  const conversation = conversations.find((item) => item.id === conversationId);
  const peerId = conversation?.type === 'direct' ? (conversation.memberIds.find((id) => id !== state.me.userId) ?? null) : null;
  const { state: relationship } = useRelationship(peerId);

  const peer = peerId ? allUsers.get(peerId) : undefined;
  // Overcord's own account only announces: nobody writes back (the server refuses it too)
  if (peer?.official) {
    return (
      <div className="mx-3 mb-3 flex items-center gap-3 rounded-lg border border-border bg-bg-secondary px-4 py-3 md:mx-4 md:mb-4">
        <SealCheckIcon size={20} weight="fill" aria-hidden className="flex-none text-accent-text" />
        <p className="text-label text-text-muted">Esta é a conta oficial do Overcord. Ela só envia avisos e novidades, e não recebe respostas. Para falar com a equipe, use o Feedback.</p>
      </div>
    );
  }
  if (!peerId || relationship.status !== 'ready' || relationship.value.relation === 'friends') return <>{children}</>;

  const blocked = relationship.value.relation === 'blocked';
  return (
    <div className="mx-3 mb-3 rounded-lg border border-border bg-bg-secondary p-3 md:mx-4 md:mb-4">
      <p className="px-4 pt-1 pb-2 text-label text-text-muted">
        {blocked
          ? 'Você não pode enviar mensagens nem ligar enquanto essa pessoa estiver bloqueada. O histórico continua disponível.'
          : 'Vocês precisam ser amigos para trocar mensagens e fazer chamadas aqui. O histórico continua disponível.'}
      </p>
      {peer && <ProfileActions userId={peer.id} username={peer.username} displayName={peer.displayName} />}
    </div>
  );
}
