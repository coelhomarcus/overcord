// Caches the retired worker created: the offline page and files waiting from the system share sheet.
const RETIRED_CACHES = ['overcord-offline-v1', 'overcord-share-v1'];

/** Unregisters the service worker older builds installed, which also ends its push subscription,
 * and deletes its caches. Safe to run on every load: it does nothing once they are gone. */
export async function removeRetiredServiceWorker(): Promise<void> {
  try {
    if ('serviceWorker' in navigator) {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(registrations.map((registration) => registration.unregister()));
    }
    if (typeof caches !== 'undefined') await Promise.all(RETIRED_CACHES.map((name) => caches.delete(name)));
  } catch {
    // a browser that refuses (private mode, storage blocked) has nothing installed to remove
  }
}
