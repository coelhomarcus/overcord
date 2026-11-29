import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useTileMenu } from '@/features/calls/useTileMenu';
import type { TileDomHandle } from '@/state/RoomContext';

const rect = { left: 0, top: 0, right: 0, bottom: 0 };

describe('useTileMenu', () => {
  it('takes the tile element registered when each menu opens', () => {
    const registry = { current: new Map<string, TileDomHandle>() };
    const { result } = renderHook(() => useTileMenu(registry));
    const grid = { root: document.createElement('div'), video: null };
    registry.current.set('p-2:avatar', grid);
    act(() => { result.current.openTileMenu('p-2:avatar', 'p-2', 'avatar', rect); });
    expect(result.current.menuTarget?.handle).toBe(grid);

    act(() => { result.current.closeTileMenu(); });
    // the tile remounted in the focused layout
    const focused = { root: document.createElement('div'), video: null };
    registry.current.set('p-2:avatar', focused);
    act(() => { result.current.openTileMenu('p-2:avatar', 'p-2', 'avatar', rect); });
    expect(result.current.menuTarget?.handle).toBe(focused);
  });
});
