import { useSyncExternalStore } from 'react';
import { fullscreenElement, subscribeFullscreen } from '@/shared/lib/fullscreen';

/** The element shown by the Fullscreen API, or null. Menus and popovers portal into it (when set) instead of `document.body`,
 * which a fullscreen element would otherwise hide. */
export function useFullscreenElement(): HTMLElement | null {
  return useSyncExternalStore(subscribeFullscreen, fullscreenElement, () => null);
}
