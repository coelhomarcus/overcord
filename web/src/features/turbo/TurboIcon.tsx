import Diamond from 'kubai-icons-react/icons/diamond';
import type { KubaiIconProps } from 'kubai-icons-react';

/** Turbo's violet, the same as its profile badge (features/badges/badgeCatalog.tsx). */
const TURBO_ICON_COLOR = '#A35BFF';

/** Turbo's mark: the Kubai diamond, which turns over when hovered. `onColor` draws it in white for a mark
 * over Turbo's own gradient. It plays when its parent is hovered, so a row or a button animates it as a
 * whole; Kubai leaves it still under reduced motion. Decorative: the word beside it names it. */
export function TurboIcon({ size = 16, onColor = false, trigger = 'parent', className }: {
  size?: number;
  onColor?: boolean;
  trigger?: KubaiIconProps['trigger'];
  className?: string;
}) {
  return <Diamond size={size} color={onColor ? '#ffffff' : TURBO_ICON_COLOR} trigger={trigger} className={className} />;
}
