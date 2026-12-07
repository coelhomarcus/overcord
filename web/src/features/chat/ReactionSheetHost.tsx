import { useTranslation } from 'react-i18next';
import { useEffect, useRef, useState } from 'react';

import { Sheet } from '@/shared/ui/motion/sheet';
import { useKeepPopoverWarm } from '@/shared/hooks/useKeepPopoverWarm';
import { EmojiPicker } from '@/features/emoji/EmojiPicker';
import { registerReactionSheet } from './reactionSheet';

export function ReactionSheetHost() {
  const { t: translateUi } = useTranslation('chat');
  const [open, setOpen] = useState(false);
  const onPickRef = useRef<((reaction: string) => void) | null>(null);
  const [serverId, setServerId] = useState<string | null>(null);
  const warmed = useKeepPopoverWarm(open);

  useEffect(() => registerReactionSheet((onPick, where) => {
    onPickRef.current = onPick;
    setServerId(where);
    setOpen(true);
  }), []);

  return (
    <Sheet open={open} onOpenChange={setOpen} side="bottom" ariaLabel={translateUi('moreEmojis')} className="bg-bg-modal">
      {warmed && (
        <EmojiPicker
          className="h-[min(26rem,70dvh)]"
          autoFocus={false}
          serverId={serverId}
          onPick={(pick) => { onPickRef.current?.(pick.key); setOpen(false); }}
        />
      )}
    </Sheet>
  );
}
