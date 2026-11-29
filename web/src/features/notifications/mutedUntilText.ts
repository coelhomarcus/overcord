import { timeOptions, type TimeFormat } from '@/shared/lib/timeFormat';
import { LOCALE } from '@/shared/lib/locale';

/** "Muted until 12 Nov, 21:05" (the day always, as a mute can end tomorrow), or until turned back on. */
export function mutedUntilText(iso: string | null, timeFormat: TimeFormat): string {
  if (!iso) return 'Silenciado até você reativar';
  const time = new Date(iso).toLocaleString(LOCALE, { day: 'numeric', month: 'short', ...timeOptions(timeFormat) });
  return `Silenciado até ${time}`;
}
