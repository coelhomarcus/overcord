import { plural } from '@/shared/lib/plural';

const unit = (count: number, one: string, other: string) => plural(count, `${count} ${one}`, `${count} ${other}`);

/** Talk time as a phrase. Values under a minute stay in seconds; the rest is floored. */
export function formatCallLength(totalSeconds: number): string {
  const seconds = Math.max(1, Math.floor(totalSeconds));
  if (seconds < 60) return unit(seconds, 'segundo', 'segundos');
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return unit(minutes, 'minuto', 'minutos');
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  const hourText = unit(hours, 'hora', 'horas');
  if (remainder === 0) return hourText;
  return `${hourText} e ${unit(remainder, 'minuto', 'minutos')}`;
}

/** The sentence one reader sees. The caller reads "Você"; everyone else reads the caller's name. */
export function dmCallLine(input: {
  viewerId: string | null;
  callerId: string | null;
  callerName: string;
  durationSeconds: number | null;
}): string {
  const mine = !!input.viewerId && input.viewerId === input.callerId;
  const name = input.callerName || 'Alguém';
  if (input.durationSeconds == null) return mine ? 'Você iniciou uma chamada.' : `${name} iniciou uma chamada.`;
  const duration = formatCallLength(input.durationSeconds);
  return mine ? `Você iniciou uma chamada que durou ${duration}.` : `${name} iniciou uma chamada que durou ${duration}.`;
}
