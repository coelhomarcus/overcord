import { describe, expect, it } from 'vitest';
import { coverCrop, tintFor, waveLight } from '@/features/auth/mosaicField';

describe('mosaicField', () => {
  it('lifts a tile a little toward white', () => {
    expect(tintFor(0, 0, 0)).toBe('rgb(13 13 13)');
    expect(tintFor(250, 250, 250)).toBe('rgb(255 255 255)');
  });

  it('crops a wide picture to a tall box from its middle, as object-fit: cover does', () => {
    expect(coverCrop(2000, 1000, 500, 1000)).toEqual({ x: 750, y: 0, width: 500, height: 1000 });
    expect(coverCrop(1000, 1000, 400, 200)).toEqual({ x: 0, y: 250, width: 1000, height: 500 });
  });

  it('keeps the light between 0 and 1, with dark troughs and full crests', () => {
    const lights: number[] = [];
    for (let col = 0; col < 200; col += 3) lights.push(waveLight(col, 10, 2));
    expect(Math.min(...lights)).toBe(0);
    expect(Math.max(...lights)).toBeGreaterThan(0.95);
    expect(Math.max(...lights)).toBeLessThanOrEqual(1);
  });

  it('moves the crest to the right as time passes', () => {
    // the column where row 0 is brightest, a moment apart
    const crest = (t: number) => {
      let best = 0;
      for (let col = 1; col < 120; col++) if (waveLight(col, 0, t) > waveLight(best, 0, t)) best = col;
      return best;
    };
    expect(crest(0.5)).toBeGreaterThan(crest(0));
  });
});
