import { StickerIcon } from '@/shared/ui/icons';
import { useState } from 'react';

import { Popover, PopoverContent, PopoverTrigger } from '@/shared/ui/primitives/popover';
import { ExpressionDetails } from '@/features/emoji/ExpressionPopover';
import { EXPRESSION_POPOVER_CLASS, useExpressionOrigin } from '@/features/emoji/expressionOrigin';
import { useOptionalRoomSelector } from '@/state/RoomContext';
import type { StickerCard } from '@/shared/types/protocol';
import { useKnownSticker, useMyStickers } from './myStickers';
import { stickerImageUrl } from './stickersApi';

const ORIGIN_DETAILS = {
  here: 'Esta figurinha é deste servidor. Você pode usá-la aqui, e em qualquer lugar com o Turbo.',
  mine: 'Esta figurinha é de um dos seus servidores. Você pode usá-la lá, e em qualquer lugar com o Turbo.',
  elsewhere: 'Esta figurinha é de um servidor em que você não está. Só os membros dele podem usá-la.',
  source: 'Esta figurinha é de',
} as const;

/** A sent sticker, drawn large and without a bubble, like Discord's. Clicking
 * it says what it is, and which server it is from when the viewer is a member
 * there (ExpressionDetails). `null` is a sticker deleted since. */
export function StickerMessage({ sticker }: { sticker: StickerCard | null }) {
  const [broken, setBroken] = useState(false);
  const known = useKnownSticker(sticker?.id ?? '');

  if (!sticker || broken) {
    return (
      <span className="mt-0.5 inline-flex items-center gap-2 rounded-md border border-border bg-bg-tertiary px-3 py-2 text-label text-text-muted">
        <StickerIcon size={16} className="flex-none" aria-hidden />
        {sticker ? `Figurinha: ${sticker.name}` : 'Figurinha indisponível'}
      </span>
    );
  }

  const name = known?.name ?? sticker.name;
  const description = known?.description ?? sticker.description;
  return (
    <Popover>
      <PopoverTrigger
        type="button"
        aria-label={`Figurinha ${name}`}
        className="mt-0.5 block size-40 rounded-lg focus-ring"
      >
        <img
          src={stickerImageUrl(sticker.id)}
          alt={description || name}
          width={160}
          height={160}
          draggable={false}
          loading="lazy"
          onError={() => setBroken(true)}
          className="size-40 object-contain"
        />
      </PopoverTrigger>
      <PopoverContent side="top" align="start" className={EXPRESSION_POPOVER_CLASS}>
        <StickerDetails id={sticker.id} name={name} />
      </PopoverContent>
    </Popover>
  );
}

/** Mounted only while the popover is open: that is when the account's
 * sticker list has to be read, if nothing else has asked for it yet. */
function StickerDetails({ id, name }: { id: string; name: string }) {
  const mine = useMyStickers(useOptionalRoomSelector((room) => room.state.me.userId) ?? null);
  const known = useKnownSticker(id);
  const origin = useExpressionOrigin('stickers', id, known?.serverId, mine.status === 'ready');
  return (
    <ExpressionDetails
      picture={<img src={stickerImageUrl(id)} alt="" draggable={false} className="size-12 object-contain" />}
      name={name}
      description={origin ? ORIGIN_DETAILS[origin.kind] : undefined}
      sourceLabel="Esta figurinha é de"
      server={origin?.server}
    />
  );
}
