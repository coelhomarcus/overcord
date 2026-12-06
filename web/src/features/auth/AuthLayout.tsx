import { useState } from 'react';
import type { ReactNode } from 'react';
import { LanguageSelect } from '@/shared/i18n/LanguageSelect';
import { cn } from '@/shared/lib/utils';
import { OvercordMark } from '@/shared/ui/OvercordMark';
import { MosaicLayer } from './MosaicLayer';
import backgroundUrl from './images/background.webp';

/** The signed-out screens' backdrop, always in the light `auth-theme` palette: the Overcord valley redrawn
 * as a mosaic of glowing dots over a blurred glow of itself, with the card in the middle of the screen.
 * The picture is small (640px wide): the mosaic needs a pixel per dot and the glow is blurred anyway. */
export function AuthBackdrop({ children }: { children: ReactNode }) {
  // the glow fades in over the night blue under it once the picture has loaded
  const [pictureShown, setPictureShown] = useState(false);
  return (
    <div className="auth-theme relative isolate flex min-h-full flex-col items-center justify-center overflow-x-hidden px-4 py-8 text-text-primary sm:px-8 sm:pb-12 sm:pt-20">
      <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#050d1c]">
        <img
          src={backgroundUrl}
          alt=""
          decoding="async"
          onLoad={() => setPictureShown(true)}
          // a soft glow of the colours between the dots; the mosaic over it is what reads as the picture
          className={cn('absolute inset-0 size-full scale-110 object-cover blur-2xl transition-opacity duration-700', pictureShown ? 'opacity-15' : 'opacity-0')}
        />
        {/* toned down over the night blue, so the backdrop stays behind the card instead of competing with it */}
        <MosaicLayer src={backgroundUrl} className="opacity-55" />
        {/* a darker rim around the card */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_35%,rgb(4_28_66/0.38))]" />
      </div>
      <div className="absolute left-8 top-8 hidden items-center gap-2.5 text-white drop-shadow-[0_2px_10px_rgb(4_28_66/0.55)] sm:flex md:left-12 md:top-10">
        <OvercordMark className="h-7 w-auto" />
        <span className="text-heading font-extrabold tracking-tight">Overcord</span>
      </div>
      <div className="flex w-full justify-center sm:max-w-120">{children}</div>
      <LanguageSelect className="mt-4 text-white" />
    </div>
  );
}

/** The card every signed-out step sits in. */
export function AuthCard({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <main
      className={cn(
        'auth-card motion-modal animate-in fade-in-0 slide-in-from-bottom-2 relative z-10 w-full rounded-3xl border border-white/70 p-6 text-text-primary sm:p-8',
        className,
      )}
    >
      {children}
    </main>
  );
}

export { AuthHeading, AuthLink, PasswordToggle } from './AuthControls';
