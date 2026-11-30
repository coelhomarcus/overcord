import { useId } from 'react';
import { cn } from '@/shared/lib/utils';
import { TURBO_PLAN_ORDER, TURBO_PLANS, formatBrl, type TurboPlan } from './turboText';

const TONES = {
  // on the theme's surfaces: the checkout
  surface: {
    option: 'border-border-default hover:bg-fill-subtle has-checked:border-border-accent has-checked:bg-fill-hover',
    dot: 'border-text-faint peer-checked:border-accent-primary',
    fill: 'bg-accent-primary',
    chip: 'bg-fill-hover text-text-secondary',
    detail: 'text-text-muted',
    text: 'text-text-strong',
  },
  // on Turbo's dark card: the plans section
  onColor: {
    option: 'border-white/15 hover:bg-white/5 has-checked:border-white/70 has-checked:bg-white/10',
    dot: 'border-white/50 peer-checked:border-white',
    fill: 'bg-white',
    chip: 'bg-white/12 text-white/85',
    detail: 'text-white/70',
    text: 'text-white',
  },
} as const;

/** The two ways to pay, as radio cards: each one's name, how it is paid, what it gives and its price. */
export function TurboPlanOptions({ value, onChange, tone, className }: {
  value: TurboPlan;
  onChange: (plan: TurboPlan) => void;
  tone: keyof typeof TONES;
  className?: string;
}) {
  const name = useId();
  const colors = TONES[tone];
  return (
    <fieldset className={cn('flex flex-col gap-2', className)}>
      <legend className="sr-only">Forma de pagamento</legend>
      {TURBO_PLAN_ORDER.map((id) => {
        const plan = TURBO_PLANS[id];
        return (
          <label
            key={id}
            className={cn(
              'flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 transition-colors motion-reduce:transition-none has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-border-accent',
              colors.option,
            )}
          >
            <input type="radio" name={name} value={id} checked={value === id} onChange={() => onChange(id)} className="peer sr-only" />
            <span aria-hidden className={cn('flex size-5 flex-none items-center justify-center rounded-full border-2 transition-colors motion-reduce:transition-none', colors.dot)}>
              <span className={cn('size-2.5 rounded-full', value === id ? colors.fill : 'bg-transparent')} />
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className={cn('text-body font-semibold', colors.text)}>{plan.label}</span>
                <span className={cn('rounded-full px-2 py-px text-micro leading-4 font-semibold tracking-wide uppercase', colors.chip)}>{plan.methods}</span>
              </span>
              <span className={cn('text-caption', colors.detail)}>{plan.detail}</span>
            </span>
            <span className={cn('flex-none text-body font-bold tabular-nums', colors.text)}>{formatBrl(plan.cents)}</span>
          </label>
        );
      })}
    </fieldset>
  );
}
