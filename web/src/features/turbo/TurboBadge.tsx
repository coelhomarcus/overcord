import { useTranslation } from 'react-i18next';
import type { ReactNode } from 'react';
import { cn } from '@/shared/lib/utils';
import { TurboIcon } from './TurboIcon';
import { openTurboUpsell } from './turboUpsell';
import { getTurboLockedLabel, TURBO_NAME, type TurboFeature } from './turboText';

const PILL = 'turbo-fill inline-flex flex-none items-center gap-1 rounded-full px-1.5 py-px text-micro leading-4 font-semibold tracking-wide text-white uppercase';

/** The small "Turbo" pill beside an option Turbo unlocks. With `feature` it is a button that opens
 * the upsell on that perk (for a spot that is locked); without, a plain label (an unlocked spot, a title). */
export function TurboBadge({ feature, className }: { feature?: TurboFeature; className?: string }) {
  const { t: translateTurbo } = useTranslation('turbo');
  const content: ReactNode = <><TurboIcon size={11} onColor trigger="none" />{TURBO_NAME}</>;
  if (!feature) return <span className={cn(PILL, className)}>{content}</span>;
  return (
    <button
      type="button"
      aria-label={getTurboLockedLabel(translateTurbo)}
      className={cn(PILL, 'cursor-pointer transition-[filter] hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-accent', className)}
      onClick={(event) => { event.stopPropagation(); openTurboUpsell(feature); }}
    >
      {content}
    </button>
  );
}
