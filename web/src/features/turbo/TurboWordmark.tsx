import { cn } from '@/shared/lib/utils';
import { TURBO_WORDMARK } from './turboStyles';
import { TURBO_NAME } from './turboText';

/** "TURBO" set as a title: the upsell title. */
export function TurboWordmark({ className }: { className?: string }) {
  return <span className={cn(TURBO_WORDMARK, className)}>{TURBO_NAME}</span>;
}
