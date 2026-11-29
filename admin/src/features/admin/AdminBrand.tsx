import { cn } from '@/shared/lib/utils';
import mark from './admin-mark.svg?no-inline';

export function AdminBrand({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex min-w-0 items-center gap-2 whitespace-nowrap', className)}>
      <img src={mark} alt="" width={30} height={30} className="size-7.5 shrink-0" />
      <span className="flex items-baseline gap-1.5">
        <span className="text-[1.1875rem] leading-none font-semibold tracking-[-0.03em] text-text-strong">Overcord</span>
        <span className="text-caption leading-none font-medium text-text-muted">Admin</span>
      </span>
    </span>
  );
}
