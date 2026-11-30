import { describe, expect, it } from 'vitest';
import { bannerAxis, bannerCrop, cropParam } from '@/features/admin/bannerCrop';

describe('bannerCrop', () => {
  it('cuts the sides of a wide picture, from left to right as the position moves', () => {
    expect(bannerAxis(3000, 1000)).toBe('x');
    expect(bannerCrop(3000, 1000, 0)).toEqual({ left: 0, top: 0, width: 1778, height: 1000 });
    expect(bannerCrop(3000, 1000, 0.5)).toEqual({ left: 611, top: 0, width: 1778, height: 1000 });
    expect(bannerCrop(3000, 1000, 1)).toEqual({ left: 1222, top: 0, width: 1778, height: 1000 });
  });

  it('cuts the top and bottom of a tall or square picture', () => {
    expect(bannerAxis(1000, 1000)).toBe('y');
    expect(bannerCrop(1000, 1000, 0.5)).toEqual({ left: 0, top: 219, width: 1000, height: 563 });
  });

  it('keeps a 16:9 picture whole', () => {
    expect(bannerAxis(1920, 1080)).toBeNull();
    expect(bannerCrop(1920, 1080, 0.5)).toEqual({ left: 0, top: 0, width: 1920, height: 1080 });
  });

  it('keeps the position inside the picture and writes the rectangle as the server reads it', () => {
    expect(bannerCrop(1000, 1000, 2)).toEqual(bannerCrop(1000, 1000, 1));
    expect(cropParam({ left: 0, top: 219, width: 1000, height: 563 })).toBe('0,219,1000,563');
  });
});
