import { useCallback, useRef, useState } from 'react';
import type { MutableRefObject } from 'react';
import type { AnchorRect, TileDomHandle, TileMenuTarget } from '@/state/RoomContext';
import type { TileKind } from './tileTypes';

/** The right-click/long-press menu on a call tile — which tile it's for and
 * where to anchor it. `menuOpenRef` exists alongside the `menuTarget` state
 * so `closeTileMenu` can report whether it actually closed something open
 * (used to distinguish "this click closed the menu" from "this click did
 * something else") without waiting on a state read.
 *
 * The tile's DOM is read here, when the menu opens, and travels with the
 * target: TileMenu must not read the registry while rendering, since the
 * compiler would keep the first element it saw for that key even after the
 * tile remounts (focus and grid render it in different places). */
export function useTileMenu(tileDomRegistry: MutableRefObject<Map<string, TileDomHandle>>) {
  const [menuTarget, setMenuTarget] = useState<TileMenuTarget | null>(null);
  const menuOpenRef = useRef(false);

  const openTileMenu = useCallback((key: string, participantId: string, kind: TileKind, rect: AnchorRect) => {
    menuOpenRef.current = true;
    setMenuTarget({ key, participantId, kind, rect, handle: tileDomRegistry.current.get(key) ?? null });
  }, [tileDomRegistry]);
  const closeTileMenu = useCallback(() => {
    if (!menuOpenRef.current) return false;
    menuOpenRef.current = false;
    setMenuTarget(null);
    return true;
  }, []);

  return { menuTarget, openTileMenu, closeTileMenu };
}
