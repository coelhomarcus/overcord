import { useTranslation } from 'react-i18next';
import type { CSSProperties, ReactNode } from 'react';
import { CallIcon, ScreenShareIcon, UsersIcon } from '@/shared/ui/icons';
import { Skeleton, SkeletonGroup } from '@/shared/ui/primitives/skeleton';
import { AdminNotice } from './AdminNotice';
import { AdminSection } from './AdminSection';
import { formatWhenShort } from './adminFormat';
import type { useAdminCallMetrics } from './adminResources';
import { currentLocale } from '@/shared/lib/locale';

export function CallMetricsSummary({ metrics, actions, showAccountsInCall }: {
  metrics: ReturnType<typeof useAdminCallMetrics>;
  actions?: ReactNode;
  showAccountsInCall?: boolean;
}) {
  const { t: translateUi } = useTranslation('operations');
  const number = new Intl.NumberFormat(currentLocale());
  const current = metrics.data?.info.current;
  const cards = [
    { label: translateUi('activeCalls'), value: current?.calls, icon: CallIcon, color: 'var(--color-chart-3)' },
    { label: translateUi('activeScreenShares'), value: current?.screens?.count, icon: ScreenShareIcon, color: 'var(--color-chart-1)' },
  ];
  if (showAccountsInCall) cards.push({ label: translateUi('callingAccounts'), value: current?.accountsInCall, icon: UsersIcon, color: 'var(--color-chart-2)' });
  const content = (
    <dl className="grid grid-cols-2 gap-3 @[600px]:grid-cols-[repeat(auto-fit,minmax(11rem,1fr))]">
      {cards.map(({ label, value, icon: Icon, color }) => (
        <div key={label} style={{ '--tile-color': color } as CSSProperties}
          className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3.5 rounded-xl bg-surface-app px-4 py-3.5 last:odd:col-span-2 @[600px]:last:odd:col-span-1">
          <span className="admin-icon-tile row-span-2 size-10"><Icon size={20} aria-hidden /></span>
          <dt className="self-end text-caption font-medium text-text-muted">{label}</dt>
          <dd className="admin-figure self-start break-words text-[1.625rem]">
            {metrics.status === 'loading' ? <Skeleton className="h-6 w-12" /> : value === undefined ? translateUi('unavailable') : number.format(value)}
          </dd>
        </div>
      ))}
    </dl>
  );
  const observed = current && new Date(current.at).toLocaleTimeString(currentLocale(), { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  return (
    <AdminSection title={translateUi('liveActivity')} description={observed && translateUi('lastReadingAtObserved', { observed })} actions={actions}>
      {metrics.status === 'loading' ? <SkeletonGroup label={translateUi('loading')}>{content}</SkeletonGroup> : content}
      {(metrics.refreshFailed || metrics.status === 'error' || metrics.status === 'missing') && (
        <AdminNotice tone="warning">{metrics.refreshFailed ? translateUi('unableToUpdateMetricsTheDisplayedTotalsMayBeOutdated') : translateUi('couldNotLoadCallAndTransmissionMetrics')}</AdminNotice>
      )}
      {current?.screens?.stale && (
        <AdminNotice tone="warning">{translateUi('theTotalScreensAreOutdatedLastReadingValidInValue1', { value1: formatWhenShort(current.screens.at) })}</AdminNotice>
      )}
    </AdminSection>
  );
}
