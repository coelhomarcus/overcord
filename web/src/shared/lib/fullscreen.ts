/** The element shown fullscreen, if any: menus and dialogs portal into it to stay visible. */
export function fullscreenElement(): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  return (document.fullscreenElement as HTMLElement | undefined) ?? null;
}

export function subscribeFullscreen(listener: () => void): () => void {
  document.addEventListener('fullscreenchange', listener);
  return () => document.removeEventListener('fullscreenchange', listener);
}

export async function enterFullscreen(element: HTMLElement): Promise<void> {
  if (!element.requestFullscreen || document.fullscreenEnabled === false) return;
  await element.requestFullscreen().catch(() => {});
}

export async function exitFullscreen(): Promise<void> {
  if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
}
