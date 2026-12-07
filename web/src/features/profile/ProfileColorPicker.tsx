import { useTranslation } from 'react-i18next';
import { CaretDownIcon } from '@/shared/ui/icons';
import { getAvatarColorOptions, colorFor } from '@/shared/Avatar';
import { ColorPicker } from '@/shared/ui/ColorPicker';
import { hexOf, presetHex } from './avatarPresets';

/** The profile colour: a button showing the colour, which opens the picker with the avatar presets and any
 * colour at all. Every change applies at once (the avatar and banner preview it); saving is the profile's Save. */
export function ProfileColorPicker({ userId, value, disabled, wide, onChange }: {
  userId: string; value: string; disabled?: boolean;
  /** a full-width swatch (the editor's "Cor da faixa") instead of the small pill */
  wide?: boolean;
  onChange: (value: string) => void;
}) {
  const { t: translateUi } = useTranslation('profile');
  const { t: translateSharedUi } = useTranslation('sharedUi');
  const presets = getAvatarColorOptions(translateSharedUi).map((option) => ({ value: option.value, label: option.label, hex: presetHex(option.value)!, css: option.css }));
  const preset = presets.find((option) => option.value === value);
  return (
    <ColorPicker
      value={value}
      presets={presets}
      fallback={presetHex('blurple')!}
      disabled={disabled}
      onChange={onChange}
      triggerLabel={translateUi('profileColourValue1', { value1: preset ? preset.label : hexOf(value).toUpperCase() })}
      triggerClassName={wide
        ? 'block h-11 w-full rounded-lg border border-border-strong transition-[filter] hover:brightness-110 focus-ring disabled:opacity-60'
        : 'touch-target relative flex items-center gap-2 rounded-full border border-border-strong bg-bg-tertiary py-1 pr-2.5 pl-1 text-caption font-medium text-text-secondary transition-colors hover:bg-fill-hover hover:text-text-primary focus-ring disabled:opacity-60 data-popup-open:bg-fill-hover'}
    >
      {wide ? (
        <span aria-hidden className="block size-full rounded-[inherit]" style={{ background: colorFor(userId, value) }} />
      ) : (<>
        <span aria-hidden className="size-5 rounded-full border border-white/20" style={{ background: colorFor(userId, value) }} />
        <span aria-hidden>{translateUi('colour')}</span>
        <CaretDownIcon size={12} aria-hidden />
      </>)}
    </ColorPicker>
  );
}
