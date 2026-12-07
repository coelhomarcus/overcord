import { useTranslation } from 'react-i18next';
import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import { Button } from '@/shared/ui/primitives/button';
import { cn } from '@/shared/lib/utils';
import { colorFor } from '@/shared/Avatar';
import { BANNER_ASPECT, bannerAxis, bannerCrop, type CropRect } from './bannerCrop';

const BANNER_TYPES = 'image/png,image/jpeg,image/gif,image/webp';
const KEY_STEP = 0.05;

interface Picked { file: File; url: string; width: number; height: number }

/** The account's 16:9 banner: what it is now, and a new picture framed by dragging it inside the
 * frame (or with the arrow keys) before it is sent. */
export function OfficialBannerEditor({ id, banner, avatarColor, busy, onUpload, onRemove }: {
  id: string;
  banner: string;
  avatarColor: string;
  busy: boolean;
  onUpload: (file: File, crop: CropRect) => Promise<boolean>;
  onRemove: () => void;
}) {
  const { t: translateUi } = useTranslation('official');
  const fileRef = useRef<HTMLInputElement>(null);
  const [picked, setPicked] = useState<Picked | null>(null);
  const [position, setPosition] = useState(0.5);

  // the picked file's address lives while it is on screen
  useEffect(() => () => { if (picked) URL.revokeObjectURL(picked.url); }, [picked]);

  function pick(file: File) {
    const url = URL.createObjectURL(file);
    const probe = new Image();
    probe.onload = () => { setPosition(0.5); setPicked({ file, url, width: probe.naturalWidth, height: probe.naturalHeight }); };
    probe.onerror = () => URL.revokeObjectURL(url);
    probe.src = url;
  }

  async function save() {
    if (!picked) return;
    if (await onUpload(picked.file, bannerCrop(picked.width, picked.height, position))) setPicked(null);
  }

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-label text-text-muted">Banner</span>
        <span className="text-caption text-text-faint">{translateUi('asInEveryProfile')}</span>
      </div>
      {picked ? (
        <Framer picked={picked} position={position} onPosition={setPosition} />
      ) : (
        <div className="overflow-hidden rounded-lg border border-border-default" style={{ aspectRatio: BANNER_ASPECT }}>
          {banner
            ? <img src={banner} alt={translateUi('currentBanner')} className="size-full object-cover" />
            : <div className="grid size-full place-items-center text-caption text-white/80" style={{ background: colorFor(id, avatarColor) }}>{translateUi('noBannerProfileShowsAccountColor')}</div>}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {picked ? (
          <>
            <span className="mr-auto text-caption text-text-muted">{bannerAxis(picked.width, picked.height) ? translateUi('dragTheImageToChooseTheClipping') : translateUi('theImageIsAlreadyAt')}</span>
            <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => setPicked(null)}>{translateUi('cancel')}</Button>
            <Button type="button" size="sm" disabled={busy} onClick={() => void save()}>{busy ? translateUi('sending') : translateUi('saveBanner')}</Button>
          </>
        ) : (
          <>
            <Button type="button" size="sm" variant="secondary" disabled={busy} onClick={() => fileRef.current?.click()}>{banner ? translateUi('switchBanner') : translateUi('sendBanner')}</Button>
            {banner && <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={onRemove}>{translateUi('removeBanner')}</Button>}
            <span className="text-caption text-text-muted">{translateUi('pngJpegGifOrWebpUpToMb')}</span>
          </>
        )}
      </div>
      <input ref={fileRef} type="file" accept={BANNER_TYPES} hidden onChange={(event) => {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (file) pick(file);
      }} />
    </div>
  );
}

/** The picked picture filling the 16:9 frame; dragging it (or the arrow keys) moves the part that shows. */
function Framer({ picked, position, onPosition }: { picked: Picked; position: number; onPosition: (next: number) => void }) {
  const { t: translateUi } = useTranslation('official');
  const frameRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ pointer: number; start: number; from: number } | null>(null);
  const axis = bannerAxis(picked.width, picked.height);

  // how many screen pixels of picture lie outside the frame along the axis it overflows
  function overflow(): number {
    const frame = frameRef.current;
    if (!frame || !axis) return 0;
    const scale = Math.max(frame.clientWidth / picked.width, frame.clientHeight / picked.height);
    return axis === 'x' ? picked.width * scale - frame.clientWidth : picked.height * scale - frame.clientHeight;
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (!axis) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { pointer: event.pointerId, start: axis === 'x' ? event.clientX : event.clientY, from: position };
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const current = drag.current;
    const room = overflow();
    if (!current || current.pointer !== event.pointerId || room <= 0) return;
    const moved = (axis === 'x' ? event.clientX : event.clientY) - current.start;
    // dragging the picture right shows more of its left side
    onPosition(Math.min(1, Math.max(0, current.from - moved / room)));
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const back = axis === 'x' ? 'ArrowLeft' : 'ArrowUp';
    const forward = axis === 'x' ? 'ArrowRight' : 'ArrowDown';
    if (event.key !== back && event.key !== forward) return;
    event.preventDefault();
    onPosition(Math.min(1, Math.max(0, position + (event.key === forward ? KEY_STEP : -KEY_STEP))));
  }

  const percent = Math.round(position * 100);
  return (
    <div
      ref={frameRef}
      role={axis ? 'slider' : undefined}
      tabIndex={axis ? 0 : undefined}
      aria-label={axis ? translateUi('bannerClippingPosition') : undefined}
      aria-orientation={axis === 'x' ? 'horizontal' : axis === 'y' ? 'vertical' : undefined}
      aria-valuemin={axis ? 0 : undefined}
      aria-valuemax={axis ? 100 : undefined}
      aria-valuenow={axis ? percent : undefined}
      aria-valuetext={axis ? `${percent}%` : undefined}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={() => { drag.current = null; }}
      onPointerCancel={() => { drag.current = null; }}
      onKeyDown={onKeyDown}
      className={cn('relative touch-none overflow-hidden rounded-lg border border-border-strong select-none focus-ring', axis === 'x' && 'cursor-ew-resize', axis === 'y' && 'cursor-ns-resize')}
      style={{ aspectRatio: BANNER_ASPECT }}
    >
      <img src={picked.url} alt="" draggable={false} className="pointer-events-none size-full object-cover"
        style={{ objectPosition: axis === 'x' ? `${position * 100}% 50%` : `50% ${position * 100}%` }} />
    </div>
  );
}
