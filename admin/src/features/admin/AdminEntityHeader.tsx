import { useTranslation } from 'react-i18next';
import type { ReactNode } from 'react';
import { cn } from '@/shared/lib/utils';
import { CopyIdButton } from './CopyIdButton';

/** Who or what an admin detail page is about: an avatar, a name, a secondary
 * line, the badges that say its state, and the id — copyable, and breakable so
 * a long one never widens the page. */
export function AdminEntityHeader({ avatar, square, title, subtitle, id, badges }: {
  avatar: ReactNode;
  /** the picture is a server's squircle, not a person's circle */
  square?: boolean;
  title: string;
  subtitle?: string;
  id: string;
  badges?: ReactNode;
}) {
  const { t: translateUi } = useTranslation('adminUi');
  return (
    <header className="admin-panel overflow-hidden">
      {/* a band of the panels' hatched blocks across the top, so a detail page reads as a profile at a glance */}
      <div aria-hidden className="relative h-20 overflow-hidden bg-[color-mix(in_oklab,var(--color-chart-1)_18%,var(--color-surface-panel))]">
        <div className="absolute inset-y-0 right-0 grid grid-flow-col grid-rows-3 gap-1 p-1.5 opacity-90">
          {['chart-1', 'chart-4', 'chart-1', 'chart-2', 'chart-1', 'chart-rest', 'chart-3', 'chart-1', 'chart-2', 'chart-rest', 'chart-1', 'chart-1'].map((tone, i) => (
            <span key={i} className="admin-hatch size-5 rounded-[5px]" style={{ backgroundColor: `var(--color-${tone})` }} />
          ))}
        </div>
      </div>
      <div className="flex flex-wrap items-end justify-between gap-4 px-4 pb-4 @[38rem]:px-5">
        <div className="flex min-w-0 flex-1 basis-64 items-start gap-4">
          {/* positioned, so it paints over the band it overlaps: the band is positioned too, and a plain
              block (a server's icon, unlike a person's avatar) would otherwise sit behind it */}
          <div className={cn('relative -mt-10 shrink-0 ring-4 ring-surface-panel', square ? 'rounded-[30%]' : 'rounded-full')}>{avatar}</div>
          <div className="min-w-0 flex-1 pt-3">
            <h1 className="admin-page-heading">{title}</h1>
            {subtitle && <p className="mt-1 wrap-anywhere text-label text-text-muted">{subtitle}</p>}
            <div className="mt-2 inline-flex max-w-full items-center gap-1 rounded-lg bg-fill-hover pl-2 text-caption text-text-muted">
              <code className="min-w-0 wrap-anywhere">{id}</code>
              <CopyIdButton id={id} label={translateUi('copyTitleId', { title })} />
            </div>
          </div>
        </div>
        {badges && <div className="flex min-w-0 flex-wrap items-center gap-2">{badges}</div>}
      </div>
    </header>
  );
}
