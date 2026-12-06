import { TurboIcon } from '@/features/turbo/TurboIcon';
import { cn } from '@/shared/lib/utils';

export function ProfileTurboIcon({ className }: { className?: string }) {
  return (
    <span role="img" aria-label="Turbo" title="Turbo" className={cn('inline-flex flex-none', className)}>
      <TurboIcon trigger="hover" />
    </span>
  );
}
