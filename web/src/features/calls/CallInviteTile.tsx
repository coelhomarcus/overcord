import { UserPlusIcon, UsersThreeIcon } from '@/shared/ui/icons';
import { useState } from 'react';

import { Button } from '@/shared/ui/primitives/button';
import { CallInviteDialog } from './CallInviteDialog';

/** Fills the empty seat next to you while you're alone in a group's call. */
export function CallInviteTile({ conversationId }: { conversationId: string }) {
  const [open, setOpen] = useState(false);

  return (
    <div data-call-invite-tile className="relative flex h-full w-full flex-col items-center justify-center gap-4 overflow-hidden rounded-lg bg-bg-tertiary p-4 text-center">
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,color-mix(in_oklch,var(--color-primary)_18%,transparent),transparent_70%)]" />
      <div aria-hidden className="relative grid size-16 place-items-center rounded-full bg-fill-subtle text-text-secondary max-[480px]:size-12">
        <UsersThreeIcon size={32} weight="fill" />
      </div>
      <div className="relative">
        <p className="text-body font-semibold text-text-primary">Ainda não chegou ninguém</p>
        <p className="mt-0.5 text-caption text-text-muted max-[480px]:hidden">Chame alguém do servidor para o canal de voz.</p>
      </div>
      <Button type="button" variant="secondary" onClick={() => setOpen(true)} className="relative">
        <UserPlusIcon size={18} weight="fill" />
        Convidar para voz
      </Button>
      <CallInviteDialog open={open} onOpenChange={setOpen} conversationId={conversationId} />
    </div>
  );
}
