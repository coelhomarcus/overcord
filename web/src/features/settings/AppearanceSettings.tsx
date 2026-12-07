import { useTranslation } from 'react-i18next';
import { LanguageSelect } from '@/shared/i18n/LanguageSelect';
import { CheckIcon } from '@/shared/ui/icons';
import { useRoom } from '@/state/RoomContext';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/primitives/tooltip';
import { cn } from '@/shared/lib/utils';
import { SettingsRadioGroup, SettingsSection, SettingsSections, SettingsSubheading } from '@/shared/ui/settings-layout';
import { Avatar } from '@/shared/Avatar';
import { TIME_FORMATS, setTimeFormat, timeOptions, useTimeFormat, type TimeFormat } from '@/shared/lib/timeFormat';
import { COLOR_THEME_IDS, COLOR_THEME_LABELS } from './useColorThemePreference';
import type { ColorThemeId } from './useColorThemePreference';
import { DENSITIES, FONTS, TEXT_SCALE, TEXT_SIZES, setDensity, setFont, setTextSize, useAppearance } from './appearancePreferences';

const DENSITY_LABEL = {
  compact: ['densityCompact', 'densityCompactHelp'],
  default: ['densityDefault', 'densityDefaultHelp'],
  comfortable: ['densityComfortable', 'densityComfortableHelp'],
} as const;

const FONT_LABEL = {
  figtree: ['fontFigtree', 'fontFigtreeHelp'],
  system: ['fontSystem', 'fontSystemHelp'],
} as const;

const TEXT_SIZE_LABEL = { small: 'textSizeSmall', default: 'textSizeDefault', large: 'textSizeLarge', larger: 'textSizeLarger' } as const;

const THEME_SWATCH: Record<ColorThemeId, string> = {
  black: '#000000',
  old: 'oklch(16% 0.004 275)',
  graphite: 'oklch(25% 0.007 265)',
  latte: '#e6e9ef',
  frappe: '#292c3c',
  macchiato: '#1e2030',
  mocha: '#181825',
};

export function AppearanceSettings() {
  const { t, i18n } = useTranslation(['settings', 'common']);
  const { colorTheme, setColorTheme } = useRoom('colorTheme', 'setColorTheme');
  const { density, textSize, font } = useAppearance();
  const timeFormat = useTimeFormat();

  return (
    <SettingsSections>
      <SettingsSection id="language" title={t('common:language')} description={t('languageHelp')}>
        <LanguageSelect hideLabel saveForNotifications />
      </SettingsSection>

      <SettingsSection id="theme" title={t('theme')} description={t('themeDescription')}>
        <div className="flex flex-col gap-4">
          <SettingsSubheading>{t('themes')}</SettingsSubheading>
          <div role="radiogroup" aria-label={t('themes')} className="flex flex-wrap gap-3">
            {COLOR_THEME_IDS.map((id) => {
              const selected = id === colorTheme;
              const name = COLOR_THEME_LABELS[id];
              return (
                <Tooltip key={id}>
                  <TooltipTrigger
                    render={
                      <button
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        aria-label={t('themeOption', { name })}
                        onClick={() => setColorTheme(id)}
                        className={cn(
                          'relative size-11 rounded-lg border focus-ring transition-shadow focus-visible:ring-offset-2 focus-visible:ring-offset-surface-app',
                          selected ? 'border-transparent ring-2 ring-accent-primary' : 'border-border-strong hover:border-text-muted',
                        )}
                        style={{ background: THEME_SWATCH[id] }}
                      />
                    }
                  >
                    {selected && (
                      <span aria-hidden className="absolute -right-2 -top-2 grid size-5 place-items-center rounded-full bg-accent-primary text-primary-foreground ring-2 ring-surface-app">
                        <CheckIcon size={12} weight="fill" />
                      </span>
                    )}
                  </TooltipTrigger>
                  <TooltipContent side="bottom">{name}</TooltipContent>
                </Tooltip>
              );
            })}
          </div>
        </div>
      </SettingsSection>

      <SettingsSection id="density" title={t('density')} description={t('densityDescription')}>
        <div className="flex flex-col gap-6">
          <AppearancePreview />
          <SettingsRadioGroup
            label={t('density')}
            value={density}
            onChange={setDensity}
            options={DENSITIES.map((value) => ({
              value,
              label: t(DENSITY_LABEL[value][0]),
              description: t(DENSITY_LABEL[value][1]),
            }))}
          />
        </div>
      </SettingsSection>

      <SettingsSection id="typography" title={t('text')} description={t('textHelp')}>
        <div className="flex flex-col gap-8">
          <div className="flex flex-col gap-4">
            <div>
              <SettingsSubheading>{t('textSize')}</SettingsSubheading>
              <p className="mt-1 text-label text-text-muted">{t('textSizeHelp')}</p>
            </div>
            <SettingsRadioGroup
              label={t('textSize')}
              value={textSize}
              onChange={setTextSize}
              options={TEXT_SIZES.map((value) => ({
                value,
                label: t(TEXT_SIZE_LABEL[value]),
                description: `${16 * TEXT_SCALE[value]} px`,
              }))}
            />
          </div>
          <div className="flex flex-col gap-4">
            <SettingsSubheading>{t('font')}</SettingsSubheading>
            <SettingsRadioGroup
              label={t('font')}
              value={font}
              onChange={setFont}
              options={FONTS.map((value) => ({
                value,
                label: t(FONT_LABEL[value][0]),
                description: t(FONT_LABEL[value][1]),
              }))}
            />
          </div>
        </div>
      </SettingsSection>

      <SettingsSection id="time-format" title={t('timeFormat')}>
        <SettingsRadioGroup
          label={t('timeFormat')}
          value={timeFormat}
          onChange={setTimeFormat}
          options={TIME_FORMATS.map((format) => {
            const example = SAMPLE_TIME.toLocaleTimeString(i18n.resolvedLanguage, timeOptions(format));
            return {
              value: format,
              label: t(TIME_FORMAT_LABEL[format]),
              description: format === 'auto' ? t('timeAutoHelp', { example }) : example,
            };
          })}
        />
      </SettingsSection>
    </SettingsSections>
  );
}

const TIME_FORMAT_LABEL = { auto: 'timeAuto', '12h': 'time12', '24h': 'time24' } as const satisfies Record<TimeFormat, string>;

// an afternoon time, so 12 and 24 hours read differently
const SAMPLE_TIME = new Date(2026, 0, 1, 14, 30);

// only its clock is shown
const PREVIEW_TIME = new Date(2026, 0, 15, 21, 4);

/** Two messages laid out with the chat's own row tokens, so a density or text
 * size shows here as it will in a conversation. Decorative: the choices below
 * say everything a screen reader needs. */
function AppearancePreview() {
  const { t, i18n } = useTranslation('settings');
  const timeFormat = useTimeFormat();
  const time = PREVIEW_TIME.toLocaleTimeString(i18n.resolvedLanguage, timeOptions(timeFormat));
  const messages = [
    { id: 'preview-ana', name: 'Ana', lines: [t('previewMessage1'), t('previewMessage2')] },
    { id: 'preview-bruno', name: 'Bruno', lines: [t('previewMessage3')] },
  ];
  return (
    <div aria-hidden className="pointer-events-none select-none overflow-hidden rounded-lg border border-border-subtle bg-surface-app py-3">
      {messages.map((message, index) => message.lines.map((line, lineIndex) => (
        <div key={`${message.id}-${lineIndex}`} className={cn(lineIndex === 0 && index > 0 ? 'mt-message-group' : 'mt-0')}>
          <div className="flex gap-3 px-4 py-message-row-y">
            <div className="w-10 flex-none">
              {lineIndex === 0 && <Avatar id={message.id} name={message.name} avatar="" size={40} className="mt-0.5" />}
            </div>
            <div className="min-w-0 flex-1">
              {lineIndex === 0 && (
                <div className="flex items-baseline gap-2">
                  <span className="truncate text-body font-medium text-text-primary">{message.name}</span>
                  <span className="flex-none text-caption text-text-muted">{time}</span>
                </div>
              )}
              <p className="text-body leading-message text-text-message">{line}</p>
            </div>
          </div>
        </div>
      )))}
    </div>
  );
}
