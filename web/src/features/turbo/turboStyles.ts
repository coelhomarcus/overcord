import { cn } from '@/shared/lib/utils';

/** The heavy slanted capitals of Turbo's headings. Capitals come from CSS, so a screen reader and a
 * test read the sentence as written. */
export const TURBO_DISPLAY = 'font-black italic uppercase tracking-tight';

// off-scale: the Turbo wordmark uses its own display size.
export const TURBO_WORDMARK = cn(TURBO_DISPLAY, 'text-[1.75rem] leading-none');
