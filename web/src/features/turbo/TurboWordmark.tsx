import { cn } from '@/shared/lib/utils';
import { TURBO_PLAN_TITLE } from './turboStyles';
import { TURBO_NAME } from './turboText';

/** "TURBO" set as a title: a plan card's, the checkout's or the upsell's. */
export function TurboWordmark({ className }: { className?: string }) {
  return <span className={cn(TURBO_PLAN_TITLE, className)}>{TURBO_NAME}</span>;
}
