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
import { LOCALE } from '@/shared/lib/locale';

const APPEARANCE_DENSITY = {
  description: 'O espaço entre as mensagens e a altura das linhas nas listas de conversas, canais e membros.',
  compact: {
    label: 'Compacta',
    description: 'Mais mensagens e conversas cabem na tela.',
  },
  default: {
    label: 'Padrão',
    description: 'O espaçamento de sempre.',
  },
  comfortable: {
    label: 'Confortável',
    description: 'Mais respiro entre as mensagens e as linhas.',
  },
} as const;

const APPEARANCE_FONT = {
  label: 'Fonte',
  figtree: {
    label: 'Figtree',
    description: 'A fonte do Overcord.',
  },
  system: {
    label: 'Fonte do sistema',
    description: 'A mesma dos outros apps deste dispositivo.',
  },
} as const;

// Each theme's own app background, drawn as is: the swatch has to look like
// the theme even while another one is active.
const TEXT_SIZE_LABEL: Record<(typeof TEXT_SIZES)[number], string> = { small: 'Pequeno', default: 'Padrão', large: 'Grande', larger: 'Maior' };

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
  const { colorTheme, setColorTheme } = useRoom('colorTheme', 'setColorTheme');
  const { density, textSize, font } = useAppearance();
  const timeFormat = useTimeFormat();

  return (
    <SettingsSections>
      <SettingsSection id="theme" title="Tema" description="Muda fundos, textos e botões da interface em todos os seus dispositivos.">
        <div className="flex flex-col gap-4">
          <SettingsSubheading>Temas</SettingsSubheading>
          <div role="radiogroup" aria-label="Temas" className="flex flex-wrap gap-3">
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
                        aria-label={`Tema ${name}`}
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

      <SettingsSection id="density" title="Densidade" description="O espaço entre as mensagens e a altura das linhas nas listas de conversas, canais e membros.">
        <div className="flex flex-col gap-6">
          <AppearancePreview />
          <SettingsRadioGroup
            label="Densidade"
            value={density}
            onChange={setDensity}
            options={DENSITIES.map((value) => ({
              value,
              label: APPEARANCE_DENSITY[value].label,
              description: APPEARANCE_DENSITY[value].description,
            }))}
          />
        </div>
      </SettingsSection>

      <SettingsSection id="typography" title="Texto" description="Muda só o texto: espaçamentos e ícones continuam do mesmo tamanho.">
        <div className="flex flex-col gap-8">
          <div className="flex flex-col gap-4">
            <div>
              <SettingsSubheading>Tamanho do texto</SettingsSubheading>
              <p className="mt-1 text-label text-text-muted">Fica salvo só neste dispositivo, porque depende da tela.</p>
            </div>
            <SettingsRadioGroup
              label="Tamanho do texto"
              value={textSize}
              onChange={setTextSize}
              options={TEXT_SIZES.map((value) => ({
                value,
                label: TEXT_SIZE_LABEL[value],
                description: `${16 * TEXT_SCALE[value]} px`,
              }))}
            />
          </div>
          <div className="flex flex-col gap-4">
            <SettingsSubheading>Fonte</SettingsSubheading>
            <SettingsRadioGroup
              label="Fonte"
              value={font}
              onChange={setFont}
              options={FONTS.map((value) => ({
                value,
                label: APPEARANCE_FONT[value].label,
                description: APPEARANCE_FONT[value].description,
              }))}
            />
          </div>
        </div>
      </SettingsSection>

      <SettingsSection id="time-format" title="Formato de tempo">
        <SettingsRadioGroup
          label="Formato de tempo"
          value={timeFormat}
          onChange={setTimeFormat}
          options={TIME_FORMATS.map((format) => ({
            value: format,
            label: TIME_FORMAT_LABEL[format],
            description: format === 'auto' ? `Segue o padrão do Brasil (${timeExample(format)}).` : timeExample(format),
          }))}
        />
      </SettingsSection>
    </SettingsSections>
  );
}

const TIME_FORMAT_LABEL: Record<TimeFormat, string> = { auto: 'Auto', '12h': '12 horas', '24h': '24 horas' };

// an afternoon time, so 12 and 24 hours read differently
const SAMPLE_TIME = new Date(2026, 0, 1, 14, 30);
const timeExample = (format: TimeFormat) => SAMPLE_TIME.toLocaleTimeString(LOCALE, timeOptions(format));

// only its clock is shown
const PREVIEW_TIME = new Date(2026, 0, 15, 21, 4);

/** Two messages laid out with the chat's own row tokens, so a density or text
 * size shows here as it will in a conversation. Decorative: the choices below
 * say everything a screen reader needs. */
function AppearancePreview() {
  const timeFormat = useTimeFormat();
  const time = PREVIEW_TIME.toLocaleTimeString(LOCALE, timeOptions(timeFormat));
  const messages = [
    { id: 'preview-ana', name: 'Ana', lines: ['Alguém topa jogar hoje à noite?', 'Começo umas nove.'] },
    { id: 'preview-bruno', name: 'Bruno', lines: ['Tô dentro! Te encontro no canal de voz.'] },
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
