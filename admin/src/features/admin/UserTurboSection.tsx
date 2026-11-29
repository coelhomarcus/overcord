import { useState } from 'react';
import { Button } from '@/shared/ui/primitives/button';
import { Input } from '@/shared/ui/primitives/input';
import { addDays, parseDayKey, todayKey } from '@/shared/lib/calendarDay';
import { grantTurbo, revokeTurbo, type AdminTurbo, type TurboDuration, type TurboGrant } from './adminApi';
import { AdminActionRow, AdminSection } from './AdminSection';
import { ReasonDialog } from './ReasonDialog';
import { formatWhen } from './adminFormat';
import { EmptyState } from '@/shared/ui/empty-state';

const DURATION_LABEL: Record<TurboDuration, string> = { '1d': '1 dia', '7d': '1 semana', '30d': '1 mês' };
const DURATIONS = Object.keys(DURATION_LABEL) as TurboDuration[];

const GRANT_STATE_LABEL: Record<TurboGrant['state'], string> = { active: 'Em vigor', scheduled: 'Começa depois', ended: 'Encerrado', revoked: 'Removido' };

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
  const [dialog, setDialog] = useState<Dialog>(null);
  const [day, setDay] = useState('');
  const today = todayKey();
  const until = endOfDay(day);
  const grantDialog = dialog && dialog !== 'revoke' ? dialog : null;

  return (
    <>
      <AdminSection title="Turbo" description="O plano pago. Conceder soma ao Turbo que a conta já tem; tudo fica registrado no histórico.">
        <div className="flex flex-col divide-y divide-border-divider">
          <AdminActionRow
            title={turbo.until ? `Ativo até ${formatWhen(turbo.until)}` : 'Sem Turbo'}
            description={turbo.until ? 'Remover encerra o Turbo agora, inclusive o tempo que ainda não começou.' : 'A conta usa os limites do plano grátis.'}
          >
            {turbo.until && <Button type="button" size="sm" variant="secondary" onClick={() => setDialog('revoke')}>Remover Turbo</Button>}
          </AdminActionRow>
          <AdminActionRow title="Conceder Turbo" description="O tempo começa quando o Turbo atual acaba, ou agora se a conta não tem.">
            <div className="flex flex-wrap gap-2">
              {DURATIONS.map((duration) => (
                <Button key={duration} type="button" size="sm" onClick={() => setDialog({ duration })}>{DURATION_LABEL[duration]}</Button>
              ))}
            </div>
          </AdminActionRow>
          <AdminActionRow title="Até uma data" description="O Turbo vai até o fim do dia escolhido, nos próximos 12 meses.">
            <form className="flex flex-wrap items-center gap-2" onSubmit={(event) => { event.preventDefault(); if (until) setDialog({ until }); }}>
              <Input type="date" aria-label="Data em que o Turbo acaba" value={day} min={today} max={addDays(today, 365)}
                onChange={(event) => setDay(event.target.value)} className="h-8 w-auto border-border bg-fill-subtle" />
              <Button type="submit" size="sm" disabled={!until}>Conceder até a data</Button>
            </form>
          </AdminActionRow>
        </div>
      </AdminSection>

      <AdminSection title="Concessões" description="Cada período de Turbo da conta, do mais recente ao mais antigo.">
        {turbo.grants.length === 0 ? <EmptyState size="compact" title="A conta nunca teve Turbo" /> : (
          <ul className="flex flex-col divide-y divide-border-divider">
            {turbo.grants.map((grant) => (
              <li key={grant.id} className="flex flex-col gap-0.5 py-2.5">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <span className="text-label font-medium text-text-strong tabular-nums">{`${formatWhen(grant.startsAt)} → ${formatWhen(grant.endsAt)}`}</span>
                  <span className="text-caption text-text-muted">{GRANT_STATE_LABEL[grant.state]}</span>
                </div>
                <span className="text-caption text-text-muted">
                  {grant.source === 'payment' ? 'Pagamento' : `Por ${grant.grantedByUsername ? `@${grant.grantedByUsername}` : 'um administrador'}`}
                  {grant.reason && `: “${grant.reason}”`}
                </span>
              </li>
            ))}
          </ul>
        )}
      </AdminSection>

      <ReasonDialog open={!!grantDialog} onOpenChange={(open) => !open && setDialog(null)} title="Conceder Turbo"
        description={grantDialog && 'duration' in grantDialog
          ? `@${username} ganha ${DURATION_LABEL[grantDialog.duration]} de Turbo, somado ao que já tem.`
          : `@${username} fica com Turbo até ${formatWhen(grantDialog?.until)}.`}
        confirmLabel="Conceder"
        onSubmit={async (reason) => {
          if (grantDialog) await mutate(() => grantTurbo(userId, grantDialog, reason));
          setDay('');
        }} />
      <ReasonDialog open={dialog === 'revoke'} onOpenChange={(open) => !open && setDialog(null)} title="Remover Turbo"
        description={`@${username} perde o Turbo agora, inclusive o tempo que ainda não começou.`} confirmLabel="Remover" destructive
        onSubmit={(reason) => mutate(() => revokeTurbo(userId, reason))} />
    </>
  );
}
