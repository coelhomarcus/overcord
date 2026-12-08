import { afterEach, describe, expect, it, vi } from 'vitest';
import { removeRetiredServiceWorker } from '@/shared/lib/retiredServiceWorker';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('removeRetiredServiceWorker', () => {
  it('unregisters every worker and deletes the caches it left', async () => {
    const unregister = vi.fn(async () => true);
    vi.stubGlobal('navigator', { serviceWorker: { getRegistrations: vi.fn(async () => [{ unregister }, { unregister }]) } });
    const deleteCache = vi.fn(async () => true);
    vi.stubGlobal('caches', { delete: deleteCache });

    await removeRetiredServiceWorker();

    expect(unregister).toHaveBeenCalledTimes(2);
    expect(deleteCache).toHaveBeenCalledWith('overcord-offline-v1');
    expect(deleteCache).toHaveBeenCalledWith('overcord-share-v1');
  });

  it('resolves when the browser refuses access to its workers', async () => {
    vi.stubGlobal('navigator', { serviceWorker: { getRegistrations: vi.fn(async () => { throw new Error('blocked'); }) } });
    await expect(removeRetiredServiceWorker()).resolves.toBeUndefined();
  });
});
