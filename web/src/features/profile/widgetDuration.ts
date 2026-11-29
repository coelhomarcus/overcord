import { LOCALE } from '@/shared/lib/locale';

export function widgetDuration(milliseconds: number): string {
  const minutes = Math.round(milliseconds / 60_000);
  const unit = minutes < 60 ? 'minute' : 'hour';
  return new Intl.NumberFormat(LOCALE, { style: 'unit', unit, maximumFractionDigits: 1 }).format(unit === 'hour' ? minutes / 60 : minutes);
}
