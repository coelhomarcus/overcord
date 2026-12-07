import { useTranslation } from 'react-i18next';
import type { QuestionIcon } from '@/shared/ui/icons';
import { cn } from '@/shared/lib/utils';

/** The kind of a support ticket: a row of pills, each a radio, the chosen one's hint under them. */
export function CategoryPicker<T extends string>({ options, value, onChange, hint, disabled }: {
  options: readonly { value: T; label: string; icon: typeof QuestionIcon }[];
  value: T;
  onChange: (next: T) => void;
  hint?: string;
  disabled?: boolean;
}) {
  const { t: translateSupportText } = useTranslation('support');
  return (
    <div className="flex flex-col gap-2">
      <div role="radiogroup" aria-label={translateSupportText('type')} className="flex flex-wrap gap-2">
        {options.map((option) => {
          const Icon = option.icon;
          const checked = value === option.value;
          return (
            <button key={option.value} type="button" role="radio" aria-checked={checked} disabled={disabled} onClick={() => onChange(option.value)}
              className={cn(
                'inline-flex h-9 items-center gap-2 rounded-full border px-3.5 text-label font-medium transition-colors focus-ring disabled:opacity-50',
                checked ? 'border-accent-primary bg-accent-primary/15 text-text-strong' : 'border-border-default text-text-secondary hover:bg-fill-hover hover:text-text-primary',
              )}>
              <Icon size={18} weight={checked ? 'fill' : 'regular'} aria-hidden className={checked ? 'text-accent-text' : undefined} />
              {option.label}
            </button>
          );
        })}
      </div>
      {hint && <p className="text-caption text-text-muted">{hint}</p>}
    </div>
  );
}
