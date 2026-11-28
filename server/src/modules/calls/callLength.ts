const unit = (count: number, one: string, other: string) => `${count} ${count === 1 ? one : other}`;

/** Talk time as a phrase. Same boundaries as the chat line: seconds, then floored minutes and hours. */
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
