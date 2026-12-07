import { useTranslation } from 'react-i18next';
import { useState } from 'react';
import { useRoom } from '@/state/RoomContext';
import { CustomStatusDialog } from './CustomStatusDialog';

/** What the owner's CustomStatusBubble needs: open the editor, clear the status, and the editor
 * itself (`dialog`), which the caller renders somewhere that outlives a closing popover. */
export function useCustomStatusActions(onError: (message: string) => void) {
  const { t: translateUi } = useTranslation('status');
  const { setPresence } = useRoom('setPresence');
  const [editorOpen, setEditorOpen] = useState(false);

  function clear() {
    setPresence({ customStatus: null })
      .catch((err: unknown) => onError(err instanceof Error ? err.message : translateUi('unableToChangeYourStatusTryAgain')));
  }

  return {
    openEditor: () => setEditorOpen(true),
    clear,
    dialog: <CustomStatusDialog open={editorOpen} onOpenChange={setEditorOpen} />,
  };
}
