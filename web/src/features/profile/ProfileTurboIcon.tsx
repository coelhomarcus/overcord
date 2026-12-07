import { TurboIcon } from '@/features/turbo/TurboIcon';
import { cn } from '@/shared/lib/utils';

export function ProfileTurboIcon({ className }: { className?: string }) {
  return (
    <span role="img" aria-label="Turbo" className={cn('pointer-events-none inline-flex flex-none select-none', className)}>
      <TurboIcon trigger="none" />
    </span>
  );
}
