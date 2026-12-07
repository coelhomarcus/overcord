import { i18n as uiI18n } from '@/shared/i18n';
import { useTranslation } from 'react-i18next';
import { useState } from 'react';
import { Button } from '@/shared/ui/primitives/button';
import { Input } from '@/shared/ui/primitives/input';
import { addDays, parseDayKey, todayKey } from '@/shared/lib/calendarDay';
import { grantTurbo, revokeTurbo, type AdminTurbo, type TurboDuration, type TurboGrant } from './adminApi';
import { AdminActionRow, AdminSection } from './AdminSection';
import { ReasonDialog } from './ReasonDialog';
import { formatWhen } from './adminFormat';
import { EmptyState } from '@/shared/ui/empty-state';

function getDurationLabel(translate = uiI18n.getFixedT(null, 'accounts')): Record<TurboDuration, string> {
  return { '1d': '1 dia', '7d': '1 semana', '30d': translate('optionMonth'), '365d': '1 ano' };
}

function getGrantStateLabel(translate = uiI18n.getFixedT(null, 'accounts')): Record<TurboGrant['state'], string> {
  return { active: translate('grantActive'), scheduled: translate('optionItStartsLater'), ended: translate('optionClosed'), revoked: translate('optionRemoved') };
}

type Dialog = { duration: TurboDuration } | { until: string } | 'revoke' | null;

/** The last moment of a `yyyy-mm-dd` day in this browser's time zone, which is how an admin reads "until". */
function endOfDay(day: string): string | null {
  const date = parseDayKey(day);
  if (!date) return null;
  date.setHours(23, 59, 59, 999);
  return date.toISOString();
}

/** Turbo given by hand: preset lengths add up after what the account holds, a date sets when it ends,
 * and removing ends it now. Each action asks for a reason and lands in the account's history. */
export function UserTurboSection({ userId, username, turbo, mutate }: {
  userId: string;
  username: string;
  turbo: AdminTurbo;
  mutate: (action: () => Promise<unknown>) => Promise<void>;
}) {
  const { t: translateUi } = useTranslation('accounts');
  const durationLabel = getDurationLabel(translateUi);
  const durations = Object.keys(durationLabel) as TurboDuration[];
  const [dialog, setDialog] = useState<Dialog>(null);
  const [day, setDay] = useState('');
  const today = todayKey();
  const until = endOfDay(day);
  const grantDialog = dialog && dialog !== 'revoke' ? dialog : null;

  return (
    <>
      <AdminSection title="Turbo" description={translateUi('grantTurboToTheAccountAndSeeTheHistory')}>
        <div className="flex flex-col divide-y divide-border-divider">
          <AdminActionRow
            title={turbo.until ? translateUi('activeUntilValue1', { value1: formatWhen(turbo.until) }) : 'Sem Turbo'}
            description={turbo.until ? translateUi('removeClosesTheTurboNowIncludingTheTimeThatHasNot') : translateUi('theAccountUsesTheDefaultLimits')}
          >
            {turbo.until && <Button type="button" size="sm" variant="secondary" onClick={() => setDialog('revoke')}>{translateUi('removeTurbo')}</Button>}
          </AdminActionRow>
          <AdminActionRow title={translateUi('deliverTurbo')} description={translateUi('timeStartsWhenTheCurrentTurboRunsOutOrNowIf')}>
            <div className="flex flex-wrap gap-2">
              {durations.map((duration) => (
                <Button key={duration} type="button" size="sm" onClick={() => setDialog({ duration })}>{durationLabel[duration]}</Button>
              ))}
            </div>
          </AdminActionRow>
          <AdminActionRow title={translateUi('untilADate')} description={translateUi('turboRunsThroughTheEndOfTheSelectedDayPickA')}>
            <form className="flex flex-wrap items-center gap-2" onSubmit={(event) => { event.preventDefault(); if (until) setDialog({ until }); }}>
              <Input type="date" aria-label={translateUi('turboExpirationDate')} value={day} min={today} max={addDays(today, 365)}
                onChange={(event) => setDay(event.target.value)} className="h-8 w-auto border-border bg-fill-subtle" />
              <Button type="submit" size="sm" disabled={!until}>{translateUi('grantToDate')}</Button>
            </form>
          </AdminActionRow>
        </div>
      </AdminSection>

      <AdminSection title={translateUi('concessions')} description={translateUi('everyTurboPeriodOfTheAccountFromTheLatestToThe')}>
        {turbo.grants.length === 0 ? <EmptyState size="compact" title={translateUi('theAccountNeverHadTurbo')} /> : (
          <ul className="flex flex-col divide-y divide-border-divider">
            {turbo.grants.map((grant) => (
              <li key={grant.id} className="flex flex-col gap-0.5 py-2.5">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <span className="text-label font-medium text-text-strong tabular-nums">{`${formatWhen(grant.startsAt)} → ${formatWhen(grant.endsAt)}`}</span>
                  <span className="text-caption text-text-muted">{getGrantStateLabel(translateUi)[grant.state]}</span>
                </div>
                <span className="text-caption text-text-muted">
                  {`Por ${grant.grantedByUsername ? `@${grant.grantedByUsername}` : translateUi('anAdministrator')}`}
                  {grant.reason && `: “${grant.reason}”`}
                </span>
              </li>
            ))}
          </ul>
        )}
      </AdminSection>

      <ReasonDialog open={!!grantDialog} onOpenChange={(open) => !open && setDialog(null)} title={translateUi('deliverTurbo')}
        description={grantDialog && 'duration' in grantDialog
          ? translateUi('usernameWinsValue2FromTurboPlusWhatYouAlreadyHave', { username, value2: durationLabel[grantDialog.duration] })
          : translateUi('usernameStaysWithTurboUntilValue2', { username, value2: formatWhen(grantDialog?.until) })}
        confirmLabel={translateUi('grant')}
        onSubmit={async (reason) => {
          if (grantDialog) await mutate(() => grantTurbo(userId, grantDialog, reason));
          setDay('');
        }} />
      <ReasonDialog open={dialog === 'revoke'} onOpenChange={(open) => !open && setDialog(null)} title={translateUi('removeTurbo')}
        description={translateUi('usernameLosesTheTurboNowIncludingTimeThatHasNotYet', { username })} confirmLabel={translateUi('remove')} destructive
        onSubmit={(reason) => mutate(() => revokeTurbo(userId, reason))} />
    </>
  );
}
