import { cn } from '@/shared/lib/utils';

// The classes Turbo's page, checkout and upsell share.

/** The heavy slanted capitals of Turbo's headings. Capitals come from CSS, so a screen reader and a
 * test read the sentence as written. */
export const TURBO_DISPLAY = 'font-black italic uppercase tracking-tight';

// off-scale: a plan's name set as a poster title, a step above the app's largest (--text-display)
/** A plan's name as a title: "GRÁTIS", "TURBO". */
export const TURBO_PLAN_TITLE = cn(TURBO_DISPLAY, 'text-[1.75rem] leading-none');

/** The white button that opens the checkout, glowing in Turbo's colours. */
export const TURBO_CTA = 'turbo-glow border-0 bg-white font-semibold text-turbo-ink hover:bg-white/90 disabled:opacity-80';
