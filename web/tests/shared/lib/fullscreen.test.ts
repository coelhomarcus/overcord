import { afterEach, describe, expect, it, vi } from 'vitest';
import { enterFullscreen, exitFullscreen, fullscreenElement } from '@/shared/lib/fullscreen';

describe('fullscreen in a browser', () => {
  afterEach(() => {
    Object.defineProperty(document, 'fullscreenElement', { value: null, configurable: true });
  });

  it('uses the Fullscreen API', async () => {
    const element = document.createElement('main');
    element.requestFullscreen = vi.fn(async () => {});

    await enterFullscreen(element);

    expect(element.requestFullscreen).toHaveBeenCalled();
  });

  it('leaves through the Fullscreen API', async () => {
    const element = document.createElement('div');
    Object.defineProperty(document, 'fullscreenElement', { value: element, configurable: true });
    document.exitFullscreen = vi.fn(async () => {});

    expect(fullscreenElement()).toBe(element);
    await exitFullscreen();

    expect(document.exitFullscreen).toHaveBeenCalled();
  });
});
