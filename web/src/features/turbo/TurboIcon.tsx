import { useId } from 'react';

/** Turbo's mark: a bolt leaning forward. `gradient` paints it in Turbo's colours; otherwise it takes
 * the text colour, for a mark drawn over the gradient itself. Decorative: the word beside it names it. */
export function TurboIcon({ size = 16, gradient = false, className }: { size?: number; gradient?: boolean; className?: string }) {
  const id = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true" focusable="false" className={className}>
      {gradient && (
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="var(--color-turbo-from)" />
            <stop offset="1" stopColor="var(--color-turbo-to)" />
          </linearGradient>
        </defs>
      )}
      <path
        fill={gradient ? `url(#${id})` : 'currentColor'}
        d="M11.9 1.4a.6.6 0 0 1 .9.6l-1.1 5.6h4.2a.6.6 0 0 1 .5.9l-7.6 9.8a.6.6 0 0 1-1-.5l1.1-5.6H4.7a.6.6 0 0 1-.5-.9l7.7-9.9Z"
      />
      <path stroke={gradient ? `url(#${id})` : 'currentColor'} strokeWidth="1.4" strokeLinecap="round" d="M2.6 6.4h2.6M1.6 9.4h2" />
    </svg>
  );
}
