import type { ReactNode } from 'react';
import { cn } from '@/shared/lib/utils';
import { TURBO_DISPLAY } from './turboStyles';

/** One part of Turbo's page that its tabs jump to, under a big slanted title. It takes focus when a tab
 * brings it into view, so a screen reader continues from there. */
export function TurboSection({ id, title, children, className }: { id: string; title: string; children: ReactNode; className?: string }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} tabIndex={-1} className={cn('flex scroll-mt-4 flex-col gap-8 outline-none md:gap-10', className)}>
      <h2 id={`${id}-title`} className={cn(TURBO_DISPLAY, 'text-center text-[clamp(1.75rem,4vw,2.75rem)] leading-none text-text-strong')}>{title}</h2>
      {children}
    </section>
  );
}

/** A dark panel with Turbo's glow, behind a card's illustration. Decorative. */
export function TurboPanel({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div aria-hidden className={cn('turbo-panel relative flex aspect-[16/10] items-center justify-center overflow-hidden rounded-xl text-white ring-1 ring-white/10', className)}>
      {children}
    </div>
  );
}
