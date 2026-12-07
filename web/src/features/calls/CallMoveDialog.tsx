import { useTranslation } from 'react-i18next';
import { ConfirmDialog } from '@/shared/ConfirmDialog';
import { conversationTitle } from '@/features/conversations/conversationUtils';
import { useRoom, useRoomState } from '@/state/RoomContext';

/** Asked before this tab takes the account's call from another tab or device: that one leaves it. */
export function CallMoveDialog() {
  const { t: translateUi } = useTranslation('calls');
  const { callMove, callElsewhere, conversations, allUsers } = useRoom('callMove', 'callElsewhere', 'conversations', 'allUsers');
  const state = useRoomState('me');
  const conversation = callElsewhere ? conversations.find((c) => c.id === callElsewhere.conversationId) : undefined;
  const name = conversation ? conversationTitle(conversation, state.me.userId, allUsers) : '';
  const description = !callElsewhere || !name
    ? translateUi('yourAccountIsOnACallOnAnotherTabOrDevice')
    : (callElsewhere.kind === 'direct' ? translateUi('yourAccountIsOnACallWithNameOnAnotherTab', { name }) : translateUi('yourAccountIsInNameOnAnotherTabOrDeviceBy', { name }));

  return (
    <ConfirmDialog
      open={callMove.open}
      onOpenChange={(open) => { if (!open) callMove.cancel(); }}
      title={translateUi('bringTheCallToThisTab')}
      description={description}
      confirmLabel={translateUi('joinHere')}
      onConfirm={callMove.confirm}
    />
  );
}
