import { i18n as uiI18n } from '@/shared/i18n';
import { plural } from '@/shared/lib/plural';

const unit = (count: number, one: string, other: string) => plural(count, `${count} ${one}`, `${count} ${other}`);

/** Talk time as a phrase. Values under a minute stay in seconds; the rest is floored. */
export function formatCallLength(totalSeconds: number): string {
  const seconds = Math.max(1, Math.floor(totalSeconds));
  if (seconds < 60) return unit(seconds, 'segundo', 'segundos');
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return unit(minutes, uiI18n.t('chat:minute'), uiI18n.t('chat:minutes'));
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  const hourText = unit(hours, uiI18n.t('chat:time'), uiI18n.t('chat:hours'));
  if (remainder === 0) return hourText;
  return `${hourText} e ${unit(remainder, uiI18n.t('chat:minute'), uiI18n.t('chat:minutes'))}`;
}

/** The sentence one reader sees. The caller reads "Você"; everyone else reads the caller's name. */
export function dmCallLine(input: {
  viewerId: string | null;
  callerId: string | null;
  callerName: string;
  durationSeconds: number | null;
}): string {
  const mine = !!input.viewerId && input.viewerId === input.callerId;
  const name = input.callerName || uiI18n.t('chat:someone');
  if (input.durationSeconds == null) return mine ? uiI18n.t('chat:youStartedACall') : uiI18n.t('chat:nameStartedACall', { name });
  const duration = formatCallLength(input.durationSeconds);
  return mine ? uiI18n.t('chat:youStartedACallThatLastedDuration', { duration }) : uiI18n.t('chat:nameStartedACallThatLastedDuration', { name, duration });
}
