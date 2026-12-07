import { useTranslation } from 'react-i18next';
import { SealCheckIcon } from '@/shared/ui/icons';
import { cn } from '@/shared/lib/utils';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/primitives/tooltip';

/** Beside the name of Overcord's own account (`PublicUser.official`), wherever that name is shown: what
 * it says is official. Sized for a line of text: `sm` in lists, `md` beside a heading. */
export function OfficialTag({ size = 'sm', className }: { size?: 'sm' | 'md'; className?: string }) {
  const { t: translateUi } = useTranslation('official');
  return (
    <Tooltip>
      <TooltipTrigger
        render={(
          <span
            className={cn(
              'inline-flex flex-none select-none items-center gap-0.5 self-center rounded-[4px] bg-accent-primary font-semibold uppercase leading-none tracking-[0.02em] text-white',
              size === 'sm' ? 'h-[15px] pl-[3px] pr-[5px] text-micro' : 'h-[18px] pl-1 pr-1.5 text-caption',
              className,
            )}
          />
        )}
      >
        <SealCheckIcon size={size === 'sm' ? 11 : 13} weight="fill" aria-hidden />
        {translateUi('official')}
      </TooltipTrigger>
      <TooltipContent>{translateUi('officialOvercordAccount')}</TooltipContent>
    </Tooltip>
  );
}

