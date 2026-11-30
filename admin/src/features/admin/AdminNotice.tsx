import { InfoIcon } from '@/shared/ui/icons';
import type { ReactNode } from 'react';
import { cn } from '@/shared/lib/utils';

const NOTICE_TONES = {
  info: { box: 'bg-[color-mix(in_oklab,var(--color-chart-1)_14%,var(--color-surface-panel))]', icon: 'text-green' },
  warning: { box: 'bg-[color-mix(in_oklab,var(--color-chart-2)_14%,var(--color-surface-panel))]', icon: 'text-yellow' },
  danger: { box: 'bg-[color-mix(in_oklab,var(--color-red)_16%,var(--color-surface-panel))]', icon: 'text-red' },
} as const;

/** Shows feedback at the top of a section, with room for a retry action. */
export function AdminNotice({ children, tone = 'info', action }: { children: ReactNode; tone?: keyof typeof NOTICE_TONES; action?: ReactNode }) {
  return (
    <div role={tone === 'info' ? 'status' : 'alert'} className={cn('flex flex-wrap items-start gap-3 rounded-2xl px-4.5 py-3.5 text-label text-text-primary', NOTICE_TONES[tone].box)}>
      <InfoIcon size={20} weight="fill" aria-hidden className={cn('mt-px flex-none', NOTICE_TONES[tone].icon)} />
      <div className="min-w-0 flex-1 basis-48">{children}</div>
      {action && <div className="flex flex-none items-center">{action}</div>}
    </div>
  );
}
