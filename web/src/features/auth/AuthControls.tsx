import { useTranslation } from 'react-i18next';
import { EyeIcon, EyeSlashIcon } from '@/shared/ui/icons';
import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/shared/lib/utils';

export function AuthHeading({ title, subtitle }: { title: string; subtitle?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col items-center gap-1.5 text-center">
      <h1 className="text-display font-extrabold tracking-tight text-text-strong">{title}</h1>
      {subtitle && <p className="text-body text-text-secondary">{subtitle}</p>}
    </div>
  );
}

/** A link-styled button that moves between the signed-out steps. */
export function AuthLink({ className, ...props }: ComponentProps<'button'>) {
  return (
    <button
      type="button"
      {...props}
      className={cn('rounded-sm text-label font-semibold text-link hover:underline focus-ring disabled:pointer-events-none disabled:opacity-50', className)}
    />
  );
}

export function PasswordToggle({ visible, onToggle }: { visible: boolean; onToggle: () => void }) {
  const { t } = useTranslation('auth');
  return (
    <button type="button" onClick={onToggle} aria-label={visible ? t('hidePassword') : t('showPassword')} className="rounded-lg focus-ring focus-visible:ring-inset">
      {visible ? <EyeSlashIcon size={20} /> : <EyeIcon size={20} />}
    </button>
  );
}
