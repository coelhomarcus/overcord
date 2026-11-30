import { useEffect, useRef, useState } from 'react';
import type { InputHTMLAttributes, ReactNode } from 'react';
import { animate, useReducedMotion } from 'motion/react';
import { cn } from '@/shared/lib/utils';

/** Whether focus landed on a text field: another field taking focus is what takes a hint away. */
function isTextField(target: EventTarget | null): boolean {
  return target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement;
}

/** A labelled text field of the signed-out screens: a red asterisk when it is required, a hint that
 * shows once it has focus, an optional control on the right (the password toggle), and its error
 * under it — announced, and with a shake when it appears. */
export function AuthField({ id, label, value, onChange, rightSlot, hint, error, required = false, disabled, className, ...inputProps }: Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'id'> & {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  rightSlot?: ReactNode;
  /** shown under the field from when it gets focus until another field does, and read as its description at
   * any time. Hiding it on any blur moved the form under a click: the mousedown on the submit button took the
   * hint away, the button jumped up, and the mouseup landed beside it, so the click did nothing. */
  hint?: string;
  error?: string;
}) {
  const reduce = useReducedMotion();
  const fieldRef = useRef<HTMLDivElement>(null);
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy = error ? errorId : hint ? hintId : undefined;
  const [hintShown, setHintShown] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  // the hint goes away when another text field takes focus, wherever focus went in between
  useEffect(() => {
    if (!hintShown) return;
    const onFocusIn = (event: FocusEvent) => {
      if (isTextField(event.target) && !wrapperRef.current?.contains(event.target as Node)) setHintShown(false);
    };
    document.addEventListener('focusin', onFocusIn);
    return () => document.removeEventListener('focusin', onFocusIn);
  }, [hintShown]);

  useEffect(() => {
    if (!error || reduce || !fieldRef.current) return;
    animate(fieldRef.current, { x: [0, -6, 6, -4, 4, -2, 0] }, { duration: 0.45 });
  }, [error, reduce]);

  return (
    <div ref={wrapperRef} className={cn('group/field flex flex-col', className)} onFocus={() => setHintShown(true)}>
      {/* the asterisk stays out of the label, so the field's name is the label alone */}
      <div className="mb-2 flex items-baseline gap-1">
        <label htmlFor={id} className="text-label font-bold text-text-strong">{label}</label>
        {required && <span aria-hidden className="text-label font-semibold text-red">*</span>}
      </div>
      <div
        ref={fieldRef}
        className={cn(
          'relative h-12 overflow-hidden rounded-xl border-[1.5px] border-border-default bg-surface-app transition-[border-color,background-color,box-shadow] duration-150',
          'hover:border-border-strong focus-within:border-accent-primary focus-within:bg-surface-panel focus-within:ring-4 focus-within:ring-accent-primary/15 focus-within:hover:border-accent-primary',
          error && 'border-red hover:border-red focus-within:border-red focus-within:ring-red/15 focus-within:hover:border-red',
          disabled && 'opacity-60',
        )}
      >
        <input
          {...inputProps}
          id={id}
          value={value}
          disabled={disabled}
          required={required}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn(
            'size-full bg-transparent pl-3.5 text-body text-text-strong caret-text-strong outline-none placeholder:text-text-muted/70',
            rightSlot ? 'pr-12' : 'pr-3.5',
            disabled && 'cursor-not-allowed',
          )}
        />
        {rightSlot && (
          <span className="absolute inset-y-0 right-0 flex items-center text-text-secondary [&_button]:grid [&_button]:size-12 [&_button]:place-items-center [&_button:hover]:text-text-strong [&_svg]:size-5">
            {rightSlot}
          </span>
        )}
      </div>
      {error && (
        <p id={errorId} role="alert" className="mt-2 text-label text-red-text">{error}</p>
      )}
      {hint && !error && (
        <p id={hintId} className={cn('mt-2 text-label text-text-secondary', !hintShown && 'hidden')}>{hint}</p>
      )}
    </div>
  );
}
