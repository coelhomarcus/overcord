import { i18n as uiI18n } from '@/shared/i18n';
import { timeOptions, type TimeFormat } from '@/shared/lib/timeFormat';
import { currentLocale } from '@/shared/lib/locale';

/** "Muted until 12 Nov, 21:05" (the day always, as a mute can end tomorrow), or until turned back on. */
export function mutedUntilText(iso: string | null, timeFormat: TimeFormat): string {
  if (!iso) return uiI18n.t('notifications:silencedUntilYouReactivate');
  const time = new Date(iso).toLocaleString(currentLocale(), { day: 'numeric', month: 'short', ...timeOptions(timeFormat) });
  return uiI18n.t('notifications:silencedUntilTime', { time });
}
