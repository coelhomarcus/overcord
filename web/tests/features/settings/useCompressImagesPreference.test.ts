import { beforeEach, describe, expect, it } from 'vitest';
import { loadCompressImages, saveCompressImages } from '@/features/settings/useCompressImagesPreference';

beforeEach(() => {
  localStorage.clear();
});

describe('loadCompressImages / saveCompressImages', () => {
  it('defaults to true (compression on) when nothing is saved', () => {
    expect(loadCompressImages()).toBe(true);
  });

  it('round-trips through save and load', () => {
    saveCompressImages(false);
    expect(loadCompressImages()).toBe(false);
    saveCompressImages(true);
    expect(loadCompressImages()).toBe(true);
  });
});
