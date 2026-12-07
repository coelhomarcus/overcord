import { useTranslation } from 'react-i18next';
import type { ReactNode } from 'react';
import { LockSimpleIcon } from '@/shared/ui/icons';
import { DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel } from '@/shared/ui/primitives/dropdown-menu';
import { TurboIcon } from './TurboIcon';
import { openTurboUpsell } from './turboUpsell';
import { getTurboLockedLabel, TURBO_NAME, type TurboFeature } from './turboText';

/** Options the account lacks, inside a menu: under a "Turbo" title in Turbo's gradient border, as real
 * menu items, so the arrow keys and screen readers reach them like the rest. */
export function TurboMenuGroup({ children }: { children: ReactNode }) {
  return (
    <DropdownMenuGroup className="turbo-border mt-1 flex flex-col rounded-lg p-1 [--turbo-surface:var(--popover)]">
      <DropdownMenuLabel className="flex items-center gap-1.5 px-1.5 pt-1 font-semibold text-turbo-text">
        <TurboIcon size={14} />
        {TURBO_NAME}
      </DropdownMenuLabel>
      {children}
    </DropdownMenuGroup>
  );
}

/** One locked option: it reads as the option it would be, with a lock, and choosing it opens the
 * upsell on `feature` instead. */
export function TurboMenuItem({ feature, label, icon }: { feature: TurboFeature; label: string; icon?: ReactNode }) {
  const { t: translateTurbo } = useTranslation('turbo');
  return (
    <DropdownMenuItem aria-label={`${label}, ${getTurboLockedLabel(translateTurbo).toLowerCase()}`} onClick={() => openTurboUpsell(feature)} className="text-text-secondary">
      {icon}
      <span className="flex-1">{label}</span>
      <LockSimpleIcon aria-hidden size={14} className="text-text-muted" />
    </DropdownMenuItem>
  );
}
