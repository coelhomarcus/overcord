import { ConfirmDialog } from '@/shared/ConfirmDialog';
import { conversationTitle } from '@/features/conversations/conversationUtils';
import { useRoom, useRoomState } from '@/state/RoomContext';

/** Asked before this tab takes the account's call from another tab or device: that one leaves it. */
export function CallMoveDialog() {
  const { callMove, callElsewhere, conversations, allUsers } = useRoom('callMove', 'callElsewhere', 'conversations', 'allUsers');
  const state = useRoomState('me');
  const conversation = callElsewhere ? conversations.find((c) => c.id === callElsewhere.conversationId) : undefined;
  const name = conversation ? conversationTitle(conversation, state.me.userId, allUsers) : '';
  const description = !callElsewhere || !name
    ? 'Sua conta está em uma chamada em outra aba ou dispositivo. Ao continuar, ela sai da chamada por lá e entra por aqui.'
    : (callElsewhere.kind === 'direct' ? `Sua conta está em uma chamada com ${name} em outra aba ou dispositivo. Ao continuar, ela sai da chamada por lá e entra por aqui.` : `Sua conta está em ${name} em outra aba ou dispositivo. Ao continuar, ela sai da chamada por lá e entra por aqui.`);

  return (
    <ConfirmDialog
      open={callMove.open}
      onOpenChange={(open) => { if (!open) callMove.cancel(); }}
      title="Trazer a chamada para esta aba?"
      description={description}
      confirmLabel="Entrar por aqui"
      onConfirm={callMove.confirm}
    />
  );
}
