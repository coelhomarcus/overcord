import { useState } from 'react';
import { ConfirmDialog } from '@/shared/ConfirmDialog';
import { useRoom } from '@/state/RoomContext';

const CONFIRM_TEXT = {
  pin: {
    title: 'Fixar mensagem',
    description: 'Fixar esta mensagem na conversa para todos verem?',
    descriptionShift: 'Fixar esta mensagem na conversa para todos verem? Segure Shift ao escolher Fixar mensagem para pular esta confirmação.',
    confirm: 'Fixar',
  },
  unpin: {
    title: 'Desafixar mensagem',
    description: 'Tem certeza de que quer desafixar esta mensagem?',
    descriptionShift: 'Tem certeza de que quer desafixar esta mensagem? Segure Shift ao clicar em desafixar para pular esta confirmação.',
    confirm: 'Desafixar',
  },
} as const;

/** A pin is seen by everyone in the conversation, and an unpin takes it from
 * everyone, so both ask first. Shift held while clicking skips the question,
 * as it does for deleting. */
export function useMessagePinConfirm({ onDone }: { onDone?: (ok: boolean) => void } = {}) {
  const { pinChatMessage } = useRoom('pinChatMessage');
  // kept after closing so the text doesn't change while the dialog fades out
  const [target, setTarget] = useState<{ msgId: number; pinned: boolean; shiftHint: boolean } | null>(null);
  const [open, setOpen] = useState(false);

  function requestPin(msgId: number, pinned: boolean, skipConfirm = false) {
    if (skipConfirm) { void pinChatMessage(msgId, pinned).then(onDone); return; }
    // read once on open rather than subscribing: every message row owns one of these
    const shiftHint = window.matchMedia?.('(hover: hover) and (pointer: fine)').matches ?? false;
    setTarget({ msgId, pinned, shiftHint });
    setOpen(true);
  }

  const kind = target?.pinned === false ? 'unpin' : 'pin';
  const pinConfirmDialog = (
    <ConfirmDialog
      open={open}
      onOpenChange={setOpen}
      title={CONFIRM_TEXT[kind].title}
      description={target?.shiftHint ? CONFIRM_TEXT[kind].descriptionShift : CONFIRM_TEXT[kind].description}
      confirmLabel={CONFIRM_TEXT[kind].confirm}
      destructive={kind === 'unpin'}
      onConfirm={() => { if (target) void pinChatMessage(target.msgId, target.pinned).then(onDone); }}
    />
  );

  return { requestPin, pinConfirmDialog };
}
