import { useEffect, useRef } from 'react';
import { useReducedMotion } from 'motion/react';
import { cn } from '@/shared/lib/utils';
import { coverCrop, tintFor, waveLight } from './mosaicField';

/** 30 frames a second is plenty for a passing wave. */
const FRAME_MS = 1000 / 30;
/** How bright every tile always is; the wave lights them up to full. */
const BASE_ALPHA = 0.62;
/** A tile's side and corner radius, as shares of the spacing between tiles. */
const TILE = 0.8;
const CORNER = 0.22;

interface Grid {
  cols: number;
  rows: number;
  /** every tile, drawn once */
  art: HTMLCanvasElement;
  /** `art` cut down to the lit tiles, redone each frame */
  lit: CanvasRenderingContext2D;
  /** one pixel per tile, its alpha how lit the tile is; stretched over `art` with smoothing, so light fades between tiles */
  mask: CanvasRenderingContext2D;
  maskData: ImageData;
}

function canvasOf(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

/** The picture `src` redrawn as a mosaic of rounded square tiles, one per cell, coloured from the pixels
 * under it, with a wave of light running across it from left to right. It covers its box as
 * `object-fit: cover` centred does. With reduced motion it draws one still frame. Nothing is drawn until
 * the picture loads (never, in tests).
 *
 * Drawing every tile costs too much for every frame, so they are drawn once; a frame is that drawing
 * faded, with the same drawing masked to the lit tiles on top. */
export function MosaicLayer({ src, className }: { src: string; className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let disposed = false;
    let frame = 0;
    let last = 0;
    let ctx: CanvasRenderingContext2D | null = null;
    let grid: Grid | null = null;
    const image = new Image();
    image.decoding = 'async';

    function layout() {
      if (!ctx || !canvas || !image.naturalWidth) return;
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (!width || !height) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      const cell = width < 640 ? 9 : 11;
      const cols = Math.ceil(width / cell);
      const rows = Math.ceil(height / cell);
      // one source pixel per tile: the picture shrunk to the grid, cropped as it is on screen
      const sampleCtx = canvasOf(cols, rows).getContext('2d', { willReadFrequently: true });
      const art = canvasOf(canvas.width, canvas.height);
      const artCtx = art.getContext('2d');
      const lit = canvasOf(canvas.width, canvas.height).getContext('2d');
      const mask = canvasOf(cols, rows).getContext('2d');
      if (!sampleCtx || !artCtx || !lit || !mask) return;
      const crop = coverCrop(image.naturalWidth, image.naturalHeight, width, height);
      sampleCtx.imageSmoothingQuality = 'high';
      sampleCtx.drawImage(image, crop.x, crop.y, crop.width, crop.height, 0, 0, cols, rows);
      const data = sampleCtx.getImageData(0, 0, cols, rows).data;
      artCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const side = cell * TILE;
      const inset = (cell - side) / 2;
      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
          const i = (row * cols + col) * 4;
          artCtx.fillStyle = tintFor(data[i], data[i + 1], data[i + 2]);
          artCtx.beginPath();
          artCtx.roundRect(col * cell + inset, row * cell + inset, side, side, side * CORNER);
          artCtx.fill();
        }
      }
      const maskData = mask.createImageData(cols, rows);
      // white everywhere; only the alpha changes
      maskData.data.fill(255);
      grid = { cols, rows, art, lit, mask, maskData };
    }

    function draw(t: number) {
      if (!ctx || !grid || !canvas) return;
      const { cols, rows, art, lit, mask, maskData } = grid;
      const width = canvas.width;
      const height = canvas.height;
      ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, width, height);
      ctx.globalAlpha = BASE_ALPHA;
      ctx.drawImage(art, 0, 0);

      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
          maskData.data[(row * cols + col) * 4 + 3] = waveLight(col, row, t) * 255;
        }
      }
      mask.putImageData(maskData, 0, 0);
      lit.globalCompositeOperation = 'copy';
      lit.drawImage(art, 0, 0);
      lit.globalCompositeOperation = 'destination-in';
      lit.imageSmoothingEnabled = true;
      lit.drawImage(mask.canvas, 0, 0, width, height);
      ctx.globalAlpha = 1 - BASE_ALPHA;
      ctx.drawImage(lit.canvas, 0, 0);
    }

    function loop(now: number) {
      frame = requestAnimationFrame(loop);
      if (now - last < FRAME_MS) return;
      last = now;
      draw(now / 1000);
    }

    // a still frame, for reduced motion and after a resize
    const still = () => draw(4);

    const observer = new ResizeObserver(() => {
      layout();
      if (reduce) still();
    });

    image.onload = () => {
      if (disposed) return;
      ctx = canvas.getContext('2d');
      if (!ctx) return;
      layout();
      observer.observe(canvas);
      if (reduce) still();
      else frame = requestAnimationFrame(loop);
    };
    image.src = src;

    return () => {
      disposed = true;
      image.onload = null;
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [src, reduce]);

  return <canvas ref={canvasRef} aria-hidden className={cn('pointer-events-none absolute inset-0 size-full', className)} />;
}
