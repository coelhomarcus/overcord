import { useSyncExternalStore } from 'react';
import type { TurboFeature } from './turboText';

// Which upsell is open, for the one TurboUpsellHost mounted in App: any locked spot opens it without
// owning a modal, and a popover that closes as it opens does not take the modal with it.

export interface TurboUpsellState {
  open: boolean;
  /** the perk it was opened for, kept after it closes so the content stays while it animates out */
  feature: TurboFeature;
}

let state: TurboUpsellState = { open: false, feature: 'general' };
const listeners = new Set<() => void>();

function set(next: TurboUpsellState): void {
  if (next.open === state.open && next.feature === state.feature) return;
  state = next;
  for (const listener of listeners) listener();
}

/** Opens the upsell on the perk `feature` asks for. */
export function openTurboUpsell(feature: TurboFeature): void {
  set({ open: true, feature });
}

export function closeTurboUpsell(): void {
  set({ ...state, open: false });
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function useTurboUpsell(): TurboUpsellState {
  return useSyncExternalStore(subscribe, () => state);
}
