import { useTranslation } from 'react-i18next';
import { PencilSimpleIcon, PlusCircleIcon, TrashIcon } from '@/shared/ui/icons';
import type { CustomStatus } from '@/shared/types/protocol';
import { timeOptions, useTimeFormat } from '@/shared/lib/timeFormat';
import { cn } from '@/shared/lib/utils';
import { Emoji, EmojiText } from '@/features/emoji/Emoji';
import { currentLocale } from '@/shared/lib/locale';

const FILL = 'bg-bg-control';
const SHELL = `border border-border-strong ${FILL}`;

/** A custom status as a thought bubble beside a profile's big avatar, its trail of dots pointing
 * down at it. With `onEdit` it is the owner's own: a small bar over it edits or clears it, and with
 * no status an invitation to set one takes its place. Without `onEdit` there is nothing to show for
 * no status. Compact rows (DM list, members, the dock) keep the one-line CustomStatusText. */
export function CustomStatusBubble({ custom, onEdit, onClear, className }: {
  custom: CustomStatus | null;
  onEdit?: () => void;
  onClear?: () => void;
  className?: string;
}) {
  const { t: translateUi } = useTranslation('status');
  const timeFormat = useTimeFormat();
  if (!custom && !onEdit) return null;

  // The big dot is fused into the bubble: its outline sits behind it, and a fill one border smaller
  // covers the bubble's own border where the two overlap, so they read as one shape. The small dot
  // hangs just off it, down toward the avatar.
  const tail = (
    <>
      <span aria-hidden className={cn('absolute -bottom-[7px] left-4 -z-10 size-3.5 rounded-full', SHELL)} />
      <span aria-hidden className={cn('pointer-events-none absolute -bottom-[6px] left-[17px] z-10 size-3 rounded-full', FILL)} />
      <span aria-hidden className={cn('absolute -bottom-[13px] left-2.5 size-2 rounded-full', SHELL)} />
    </>
  );

  if (!custom) {
    return (
      <div data-custom-status-bubble className={cn('relative isolate w-fit max-w-full motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95', className)}>
        <button
          type="button"
          onClick={onEdit}
          aria-label={translateUi('setACustomStatus')}
          className={cn(
            SHELL,
            'touch-target relative flex max-w-full items-center gap-1.5 rounded-2xl px-3 py-1.5 text-left text-label text-text-muted transition-colors hover:text-text-primary focus-ring',
          )}
        >
          <PlusCircleIcon size={18} weight="fill" className="flex-none" />
          {/* line-clamp clips at the text's advance, and the italic's last letters lean past it: the padding
              keeps the slant of the question mark inside the box */}
          <span className="line-clamp-2 min-w-0 pr-0.5 italic">{translateUi('howSYourDay')}</span>
        </button>
        {tail}
      </div>
    );
  }

  const full = [custom.emoji, custom.text].filter(Boolean).join(' ');
  const until = custom.expiresAt
    ? translateUi('upToValue1', { value1: new Date(custom.expiresAt).toLocaleTimeString(currentLocale(), timeOptions(timeFormat)) })
    : null;

  return (
    <div data-custom-status-bubble className={cn('group/bubble relative isolate w-fit max-w-full motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95', className)}>
      <div
        title={until ? `${full} (${until})` : full}
        data-custom-status
        className={cn(SHELL, 'flex min-w-0 items-start gap-1.5 rounded-2xl px-3 py-1.5 text-label text-text-primary')}
      >
        {custom.emoji && <span aria-hidden={!!custom.text} className={cn('flex-none leading-5', !custom.text && 'text-heading')}><Emoji emoji={custom.emoji} /></span>}
        {custom.text && <span className="line-clamp-2 min-w-0 leading-5 wrap-break-word"><EmojiText text={custom.text} /></span>}
        {until && <span className="sr-only">{until}</span>}
      </div>
      {tail}
      {onEdit && (
        // Above the bubble, so it never covers the text; shown on hover or when one of its buttons has
        // focus, and always on touch screens, which have no hover.
        <div
          role="group"
          aria-label={translateUi('customStatusActions')}
          className={cn(
            // fingertip-sized on a touch screen, and spaced so the two 44px hit areas do not overlap
            'absolute -top-7 right-0 flex rounded-md p-0.5 shadow-popover transition-opacity pointer-coarse:-top-11 pointer-coarse:gap-2',
            'bg-popover border border-border-strong',
            'opacity-0 group-hover/bubble:opacity-100 focus-within:opacity-100 pointer-coarse:opacity-100',
          )}
        >
          <button
            type="button"
            onClick={onEdit}
            aria-label={translateUi('editCustomStatus')}
            className="touch-target relative grid size-6 place-items-center rounded-sm pointer-coarse:size-9 text-text-secondary hover:bg-fill-hover hover:text-text-primary focus-ring"
          >
            <PencilSimpleIcon size={14} />
          </button>
          {onClear && (
            <button
              type="button"
              onClick={onClear}
              aria-label={translateUi('clearCustomStatus')}
              className="touch-target relative grid size-6 place-items-center rounded-sm pointer-coarse:size-9 text-text-secondary hover:bg-red/12 hover:text-red-text focus-ring"
            >
              <TrashIcon size={14} />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
