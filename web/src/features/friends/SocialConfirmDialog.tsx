import { useTranslation } from 'react-i18next';
import { ConfirmDialog } from '@/shared/ConfirmDialog';

export type SocialConfirm = { kind: 'remove' | 'block'; userId: string; displayName: string };

/** Keep destructive relationship actions consistently worded across entry points. */
export function SocialConfirmDialog({ target, onCancel, onConfirm }: {
  target: SocialConfirm | null;
  onCancel: () => void;
  onConfirm: (target: SocialConfirm) => void;
}) {
  const { t: translateUi } = useTranslation('friends');
  const isBlock = target?.kind === 'block';
  return (
    <ConfirmDialog
      open={!!target}
      onOpenChange={(open) => { if (!open) onCancel(); }}
      title={isBlock ? translateUi('blockPerson') : translateUi('removeFriendship')}
      description={
        isBlock
          ? translateUi('blockingValue1RemovesFriendshipAndPreventsPrivateMessagesAndCallsBetween', { value1: target?.displayName ?? '' })
          : translateUi('removeValue1FromYourFriendsYouCanStillSeeTheHistory', { value1: target?.displayName ?? '' })
      }
      confirmLabel={isBlock ? translateUi('block') : translateUi('remove')}
      destructive
      onConfirm={() => { if (target) onConfirm(target); }}
    />
  );
}
