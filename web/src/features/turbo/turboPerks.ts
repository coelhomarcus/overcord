import { ImageIcon, MonitorIcon, PaintBrushIcon, PaperclipIcon, SmileyIcon, TextAaIcon, type IconComponent } from '@/shared/ui/icons';
import { currentLocale } from '@/shared/lib/locale';
import type { TurboPerk } from './turboText';

/** Each perk's icon, the same in the upsell and on the Turbo page. */
export const PERK_ICON: Record<TurboPerk['feature'], IconComponent> = {
  nameStyle: TextAaIcon,
  profileTheme: PaintBrushIcon,
  uploads: PaperclipIcon,
  streamQuality: MonitorIcon,
  expressions: SmileyIcon,
  uncompressed: ImageIcon,
};

/** "15 de janeiro de 2099": the day a Turbo lasts until. */
export function formatTurboEnd(date: Date): string {
  return new Intl.DateTimeFormat(currentLocale(), { dateStyle: 'long' }).format(date);
}
