import { TIME_FORMATS, setTimeFormat, timeOptions, useTimeFormat, type TimeFormat } from '@/shared/lib/timeFormat';
import { LOCALE } from '@/shared/lib/locale';
import { SettingsRadioGroup, SettingsSection, SettingsSections } from '@/shared/ui/settings-layout';

// an afternoon time, so 12 and 24 hours read differently
const SAMPLE_TIME = new Date(2026, 0, 1, 14, 30);

const LABEL: Record<TimeFormat, string> = { auto: 'Auto', '12h': '12 horas', '24h': '24 horas' };

export function TimeFormatSettings() {
  const timeFormat = useTimeFormat();
  const example = (format: TimeFormat) => SAMPLE_TIME.toLocaleTimeString(LOCALE, timeOptions(format));

  return (
    <SettingsSections>
      <SettingsSection id="time-format" title="Formato de tempo">
        <SettingsRadioGroup
          label="Formato de tempo"
          value={timeFormat}
          onChange={setTimeFormat}
          options={TIME_FORMATS.map((format) => ({
            value: format,
            label: LABEL[format],
            description: format === 'auto' ? `Segue o padrão do Brasil (${example(format)}).` : example(format),
          }))}
        />
      </SettingsSection>
    </SettingsSections>
  );
}
