import type { CSSProperties } from 'react';
import Gem from 'kubai-icons-react/icons/gem';
import Heart from 'kubai-icons-react/icons/heart';
import Rocket from 'kubai-icons-react/icons/rocket';
import Sparkles from 'kubai-icons-react/icons/sparkles';
import Star from 'kubai-icons-react/icons/star';
import type { KubaiIconComponent } from 'kubai-icons-react';
import { cn } from '@/shared/lib/utils';

interface Ornament { icon: KubaiIconComponent; color: string; size: number; className: string; tilt: number; delay: number }

// where each floats, around the centred heading: only from md up, where there is room beside it
const SETS: Record<'hero' | 'cta', readonly Ornament[]> = {
  hero: [
    { icon: Star, color: '#C9A6FF', size: 72, className: 'top-[6%] left-[5%]', tilt: -14, delay: 0 },
    { icon: Gem, color: '#FF7AD9', size: 64, className: 'top-[60%] left-[9%]', tilt: 12, delay: 1.2 },
    { icon: Rocket, color: '#7AD7FF', size: 88, className: 'top-[30%] right-[9%]', tilt: 10, delay: 0.6 },
    { icon: Sparkles, color: '#FFD166', size: 44, className: 'top-[10%] right-[24%]', tilt: -8, delay: 2 },
    { icon: Heart, color: '#FF5C8A', size: 40, className: 'bottom-[16%] right-[20%]', tilt: 16, delay: 1.6 },
  ],
  cta: [
    { icon: Star, color: '#C9A6FF', size: 60, className: 'top-[18%] left-[18%]', tilt: 12, delay: 0.4 },
    { icon: Sparkles, color: '#FFD166', size: 44, className: 'bottom-[30%] left-[12%]', tilt: -10, delay: 1.4 },
    { icon: Gem, color: '#FF7AD9', size: 56, className: 'top-[26%] right-[16%]', tilt: -12, delay: 0.9 },
    { icon: Heart, color: '#FF5C8A', size: 40, className: 'bottom-[34%] right-[11%]', tilt: 14, delay: 2.1 },
  ],
};

/** The Kubai icons floating around a heading on Turbo's page. Decorative. */
export function TurboOrnaments({ set }: { set: keyof typeof SETS }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 hidden md:block">
      {SETS[set].map(({ icon: Icon, color, size, className, tilt, delay }) => (
        <span
          key={`${Icon.displayName}-${className}`}
          className={cn('turbo-float absolute opacity-90 drop-shadow-[0_10px_24px_rgb(0_0_0/0.35)]', className)}
          style={{ '--turbo-tilt': `${tilt}deg`, '--turbo-delay': `${delay}s` } as CSSProperties}
        >
          <Icon size={size} color={color} trigger="none" />
        </span>
      ))}
    </div>
  );
}
