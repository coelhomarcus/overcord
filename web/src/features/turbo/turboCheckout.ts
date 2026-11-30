import { useSyncExternalStore } from 'react';
import { TURBO_DEFAULT_PLAN, type TurboPlan } from './turboText';

// Whether the checkout is open and on which plan, for the one TurboCheckoutHost mounted in App: the
// page, its floating bar and the upsell all open the same checkout without owning a modal.

export interface TurboCheckoutState {
  open: boolean;
  /** the option chosen, kept after it closes so the content stays while it animates out */
  plan: TurboPlan;
}

let state: TurboCheckoutState = { open: false, plan: TURBO_DEFAULT_PLAN };
const listeners = new Set<() => void>();

function set(next: TurboCheckoutState): void {
  if (next.open === state.open && next.plan === state.plan) return;
  state = next;
  for (const listener of listeners) listener();
}

/** Opens the checkout on `plan`, or on the one last chosen. */
export function openTurboCheckout(plan: TurboPlan = state.plan): void {
  set({ open: true, plan });
}

export function closeTurboCheckout(): void {
  set({ ...state, open: false });
}

export function chooseTurboPlan(plan: TurboPlan): void {
  set({ ...state, plan });
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function useTurboCheckout(): TurboCheckoutState {
  return useSyncExternalStore(subscribe, () => state);
}
