// The pure part of the signed-out screens' mosaic layer (MosaicLayer.tsx): each tile's colour from the
// picture under it, and how lit it is as the wave passes.

/** A tile's colour: the picture's own, a little brighter, since the tiles sit on a dark ground. */
export function tintFor(r: number, g: number, b: number): string {
  const lift = (channel: number) => Math.min(255, Math.round(channel * 1.12 + (255 - channel) * 0.05));
  return `rgb(${lift(r)} ${lift(g)} ${lift(b)})`;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/** Where the picture crops to when it covers a box of the given size, as `object-fit: cover` centred
 * does: the part of the source that shows, in source pixels. */
export function coverCrop(sourceWidth: number, sourceHeight: number, boxWidth: number, boxHeight: number) {
  const scale = Math.max(boxWidth / sourceWidth, boxHeight / sourceHeight);
  const width = boxWidth / scale;
  const height = boxHeight / scale;
  return { x: (sourceWidth - width) / 2, y: (sourceHeight - height) / 2, width, height };
}

/** How lit the tile at column `col`, row `row` is at `t` seconds, 0 to 1: crests of light running from
 * left to right, their fronts swaying gently from row to row. */
export function waveLight(col: number, row: number, t: number): number {
  const sway = Math.sin(row * 0.06 + t * 0.4) * 1.2;
  return smoothstep(0.35, 1, Math.sin(col * 0.05 - t * 1.4 + sway));
}
