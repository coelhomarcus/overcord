import type { Locale } from '../../lib/localization.js';

/** Talk time as a phrase. Same boundaries as the chat line: seconds, then floored minutes and hours. */
export function formatCallLength(totalSeconds: number, locale: Locale = 'pt-BR'): string {
  const unit = (count: number, unit: 'second' | 'minute' | 'hour') =>
    new Intl.NumberFormat(locale, { style: 'unit', unit, unitDisplay: 'long' }).format(count);
  const seconds = Math.max(1, Math.floor(totalSeconds));
  if (seconds < 60) return unit(seconds, 'second');
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return unit(minutes, 'minute');
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  const hourText = unit(hours, 'hour');
  if (remainder === 0) return hourText;
  return new Intl.ListFormat(locale, { type: 'conjunction' }).format([hourText, unit(remainder, 'minute')]);
}
