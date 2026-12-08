import { beforeEach, describe, expect, it } from 'vitest';
import { loadShowStats, saveShowStats, loadNotifyVolume, saveNotifyVolume } from '@/features/settings/useSettingsPreference';
import { loadShowTileBanners, saveShowTileBanners } from '@/features/settings/useTileBannerPreference';
import { LOCAL_STORAGE_KEYS, localStorageStore } from '@/shared/lib/localStorage';

beforeEach(() => {
  localStorage.clear();
});

describe('loadShowStats / saveShowStats', () => {
  it('defaults to true when nothing is saved (only an explicit "0" turns it off)', () => {
    expect(loadShowStats()).toBe(true);
  });

  it('loads false after saving false', () => {
    saveShowStats(false);
    expect(loadShowStats()).toBe(false);
  });

  it('loads true after saving true', () => {
    saveShowStats(false);
    saveShowStats(true);
    expect(loadShowStats()).toBe(true);
  });
});

describe('loadNotifyVolume / saveNotifyVolume', () => {
  it('defaults to 0.65 when nothing is saved', () => {
    expect(loadNotifyVolume()).toBe(0.65);
  });

  it('round-trips through save and load', () => {
    saveNotifyVolume(0.3);
    expect(loadNotifyVolume()).toBe(0.3);
  });

  it('falls back to the default for a corrupt stored value', () => {
    localStorageStore.set(LOCAL_STORAGE_KEYS.notifyVolume, 'not-a-number');
    expect(loadNotifyVolume()).toBe(0.65);
  });

  it('clamps a stored value outside 0..1', () => {
    localStorageStore.set(LOCAL_STORAGE_KEYS.notifyVolume, '5');
    expect(loadNotifyVolume()).toBe(1);
    localStorageStore.set(LOCAL_STORAGE_KEYS.notifyVolume, '-2');
    expect(loadNotifyVolume()).toBe(0);
  });
});

describe('loadShowTileBanners / saveShowTileBanners', () => {
  it('defaults to true when nothing is saved', () => {
    expect(loadShowTileBanners()).toBe(true);
  });

  it('loads false after saving false', () => {
    saveShowTileBanners(false);
    expect(loadShowTileBanners()).toBe(false);
  });

  it('loads true after saving true', () => {
    saveShowTileBanners(false);
    saveShowTileBanners(true);
    expect(loadShowTileBanners()).toBe(true);
  });
});
