import { CrownIcon, ImageIcon, MonitorIcon, PaintBrushIcon, PaperclipIcon, SmileyIcon, TextAaIcon, type IconComponent } from '@/shared/ui/icons';
import { LOCALE } from '@/shared/lib/locale';
import type { TurboPerk } from './turboText';

/** Each perk's icon, the same in the upsell and on the Turbo page. */
export const PERK_ICON: Record<TurboPerk['feature'], IconComponent> = {
  nameStyle: TextAaIcon,
  profileTheme: PaintBrushIcon,
  uploads: PaperclipIcon,
  streamQuality: MonitorIcon,
  expressions: SmileyIcon,
  uncompressed: ImageIcon,
  badge: CrownIcon,
};

/** "15 de janeiro de 2099": the day a Turbo lasts until. */
export const TURBO_UNTIL = new Intl.DateTimeFormat(LOCALE, { dateStyle: 'long' });
