import { i18n as uiI18n } from '@/shared/i18n';
import { timeOptions, type TimeFormat } from '@/shared/lib/timeFormat';
import { currentLocale } from '@/shared/lib/locale';

function isSameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export function formatTime(ts: number, timeFormat: TimeFormat): string {
  const date = new Date(ts);
  const now = new Date();
  const time = date.toLocaleTimeString(currentLocale(), timeOptions(timeFormat));
  if (isSameDay(date, now)) return time;
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (isSameDay(date, yesterday)) return uiI18n.t('sharedUi:yesterdayAtTime', { time });
  const dateStr = date.toLocaleDateString(currentLocale(), { day: '2-digit', month: '2-digit', year: 'numeric' });
  return `${dateStr}, ${time}`;
}

export function formatDateHeading(ts: number): string {
  return new Date(ts).toLocaleDateString(currentLocale(), { day: 'numeric', month: 'long', year: 'numeric' });
}
