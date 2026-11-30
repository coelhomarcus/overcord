import { LOCAL_STORAGE_KEYS, localStorageStore } from '@/shared/lib/localStorage';

// Whether this browser has a sign-up waiting for its email. The attempt itself lives on the server behind an
// HttpOnly cookie the page cannot read; this flag only says it is worth asking, so a signed-out visit that
// never signed up makes no extra request. Losing it costs nothing: signing in with the password finds the
// attempt again.

export function rememberPendingSignup(): void {
  localStorageStore.set(LOCAL_STORAGE_KEYS.pendingSignup, '1');
}

export function forgetPendingSignup(): void {
  localStorageStore.remove(LOCAL_STORAGE_KEYS.pendingSignup);
}

export function hasPendingSignup(): boolean {
  return localStorageStore.get(LOCAL_STORAGE_KEYS.pendingSignup) === '1';
}
