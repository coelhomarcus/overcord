import { beforeEach, describe, expect, it } from 'vitest';
import { loadDevicePreference, saveDevicePreference } from '@/features/settings/useDevicePreference';

beforeEach(() => {
  localStorage.clear();
});

describe('loadDevicePreference / saveDevicePreference', () => {
  it('returns null when nothing is saved', () => {
    expect(loadDevicePreference('audioinput')).toBeNull();
  });

  it('round-trips through save and load', () => {
    saveDevicePreference('audioinput', 'mic-123');
    expect(loadDevicePreference('audioinput')).toBe('mic-123');
  });

  it('stores each device kind under its own key', () => {
    saveDevicePreference('audioinput', 'mic-1');
    saveDevicePreference('videoinput', 'cam-1');
    saveDevicePreference('audiooutput', 'speaker-1');
    expect(loadDevicePreference('audioinput')).toBe('mic-1');
    expect(loadDevicePreference('videoinput')).toBe('cam-1');
    expect(loadDevicePreference('audiooutput')).toBe('speaker-1');
  });
});
