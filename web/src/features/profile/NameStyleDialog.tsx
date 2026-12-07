import { useTranslation } from 'react-i18next';
import { useState } from 'react';
import { AtIcon, EyedropperIcon, ShuffleIcon } from '@/shared/ui/icons';
import { Avatar } from '@/shared/Avatar';
import { ColorPicker } from '@/shared/ui/ColorPicker';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/primitives/dialog';
import { Button } from '@/shared/ui/primitives/button';
import { contrastOn } from '@/shared/lib/colorMath';
import { cn } from '@/shared/lib/utils';
import type { NameStyle, ProfileTheme } from '@/shared/types/protocol';
import { TurboBadge } from '@/features/turbo/TurboBadge';
import { BANNER_ASPECT_RATIO, bannerStyle } from './profileBanner';
import {
  DEFAULT_NAME_STYLE, NAME_EFFECTS, NAME_FONTS, effectInfo, profileThemeProps, randomNameStyle, withEffect,
  type ColorSet,
} from './profileStyle';
import { StyledName } from './StyledName';

export interface NameStylePreviewUser {
  id: string;
  displayName: string;
  username: string;
  avatar: string;
  avatarColor: string;
  banner: string;
}

const SECTION_TITLE = 'flex items-center gap-2 text-label font-semibold text-text-strong';
const TILE = 'flex items-center justify-center rounded-lg border bg-bg-tertiary transition-colors focus-ring';
const tileState = (selected: boolean) => (selected ? 'border-border-accent bg-fill-active' : 'border-border-subtle hover:bg-fill-hover');

const swatchBackground = (colors: readonly string[]) => (colors.length === 1 ? colors[0] : `linear-gradient(90deg, ${colors.join(', ')})`);
const sameColors = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((color, index) => color === b[index]);

/** One of the effect's colours, as a round button opening the colour picker. */
function ColorSlot({ color, label, onChange }: { color: string; label: string; onChange: (color: string) => void }) {
  return (
    <ColorPicker
      value={color}
      fallback={color}
      triggerLabel={`${label}: ${color.toUpperCase()}`}
      triggerClassName="flex size-9 flex-none items-center justify-center rounded-full border-2 border-white/80 shadow-[0_0_0_1px_rgb(0_0_0/0.35)] transition-transform hover:scale-105 focus-ring"
      onChange={(next) => { if (next) onChange(next); }}
    >
      <span aria-hidden className="flex size-full items-center justify-center rounded-full" style={{ background: color, color: contrastOn(color) }}>
        <EyedropperIcon size={14} />
      </span>
    </ColorPicker>
  );
}

function ColorChoices({ style, onChange }: { style: NameStyle; onChange: (style: NameStyle) => void }) {
  const { t: translateUi } = useTranslation('profile');
  const effect = effectInfo(style.effect);
  const setColor = (index: number, color: string) => onChange({ ...style, colors: style.colors.map((current, at) => (at === index ? color : current)) });
  const pickPreset = (preset: ColorSet) => onChange({ ...style, colors: [...preset.colors] });
  return (
    <div className="flex flex-wrap items-center gap-2">
      {/* the colours themselves: one for a plain effect, all five of Prism's on one bar */}
      <div
        role="group"
        aria-label={translateUi('yourColors')}
        className={cn('flex items-center gap-1.5', effect.colors > 1 && 'rounded-full p-1')}
        style={effect.colors > 1 ? { background: swatchBackground(style.colors) } : undefined}
      >
        {style.colors.map((color, index) => (
          <ColorSlot key={index} color={color} label={effect.slotLabel(index, translateUi)} onChange={(next) => setColor(index, next)} />
        ))}
      </div>
      <div role="group" aria-label={translateUi('defaults')} className="flex flex-wrap items-center gap-2">
        {effect.presets.map((preset) => {
          const selected = sameColors(preset.colors, style.colors);
          return (
            <button
              key={preset.label}
              type="button"
              aria-label={translateUi('useLabel', { label: translateUi(preset.label) })}
              title={translateUi(preset.label)}
              aria-pressed={selected}
              onClick={() => pickPreset(preset)}
              className={cn(
                'size-9 flex-none rounded-lg transition-transform hover:scale-105 focus-ring',
                effect.colors > 1 && 'w-12',
                selected && 'ring-2 ring-text-strong ring-offset-2 ring-offset-bg-modal',
              )}
              style={{ background: swatchBackground(preset.colors) }}
            />
          );
        })}
      </div>
    </div>
  );
}

/** The editor's preview: the name on a small profile, in a message and in a list, as Discord shows it. */
function NamePreview({ user, style, theme }: { user: NameStylePreviewUser; style: NameStyle; theme: ProfileTheme | undefined }) {
  const { t: translateUi } = useTranslation('profile');
  // the card's banner is 16:9 of its 20rem, a little flatter, with a 64px avatar under it
  const themed = profileThemeProps(theme ? { theme } : null, 'calc(20rem * 9 / 16 / 1.4 + 3rem)');
  return (
    <div aria-hidden className="flex w-full max-w-80 flex-col gap-3">
      <div className={cn('overflow-hidden rounded-xl border border-border-strong bg-bg-modal shadow-popover', themed.className)} style={themed.style}>
        <div style={{ ...bannerStyle(user), aspectRatio: BANNER_ASPECT_RATIO * 1.4 }} />
        <div className="px-4 pb-4">
          <div className="-mt-9 w-fit rounded-full bg-bg-modal p-1">
            <Avatar id={user.id} name={user.displayName} avatar={user.avatar} avatarColor={user.avatarColor} size={64} />
          </div>
          <p className="mt-1.5 truncate text-heading font-bold text-text-strong">
            <StyledName name={user.displayName} style={style} motion="always" />
          </p>
          <p className="flex items-center gap-0.5 text-label text-text-muted"><AtIcon size={13} />{user.username}</p>
        </div>
      </div>
      <div className="ml-6 flex gap-3 rounded-xl border border-border-subtle bg-bg-secondary p-3">
        <Avatar id={user.id} name={user.displayName} avatar={user.avatar} avatarColor={user.avatarColor} size={36} />
        <div className="min-w-0">
          <p className="flex items-baseline gap-2">
            <StyledName name={user.displayName} style={style} motion="always" className="truncate text-body font-medium text-text-primary" />
            <span className="text-caption text-text-muted">{translateUi('now')}</span>
          </p>
          <p className="text-body text-text-message">{translateUi('lookAtMyNewName')}</p>
        </div>
      </div>
      <div className="flex items-center gap-3 rounded-xl border border-border-subtle bg-bg-secondary px-3 py-2">
        <Avatar id={user.id} name={user.displayName} avatar={user.avatar} avatarColor={user.avatarColor} size={32} />
        <StyledName name={user.displayName} style={style} motion="always" className="truncate text-body font-medium text-text-primary" />
      </div>
    </div>
  );
}

/** Picks the display name's font, effect and colours, with a live preview: Discord's "Alterar estilo do
 * nome exibido". Nothing changes until Aplicar; the profile's own Save (or the preview) takes it from there. */
export function NameStyleDialog({ open, onOpenChange, value, theme, user, onApply }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** the style it opens on, none for the plain name */
  value: NameStyle | undefined;
  theme: ProfileTheme | undefined;
  user: NameStylePreviewUser;
  onApply: (style: NameStyle | undefined) => void;
}) {
  const { t: translateUi } = useTranslation('profile');
  const [style, setStyle] = useState<NameStyle>(value ?? DEFAULT_NAME_STYLE);
  // every opening starts from what the profile has now
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setStyle(value ?? DEFAULT_NAME_STYLE);
  }
  const effect = effectInfo(style.effect);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-[min(46rem,calc(100dvh-2rem))] flex-col gap-0 overflow-hidden p-0 sm:max-w-4xl">
        <div className="grid min-h-0 flex-1 md:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
          <div className="scrollbar-none flex min-h-0 flex-col gap-6 overflow-y-auto p-6">
            <DialogHeader>
              <DialogTitle>{translateUi('changeDisplayedNameStyle')}</DialogTitle>
              <DialogDescription className="sr-only">{translateUi('chooseTheFontEffectAndColorsOfYourName')}</DialogDescription>
            </DialogHeader>

            <section className="flex flex-col gap-3">
              <h3 className={SECTION_TITLE}>{translateUi('chooseAFont')} <TurboBadge /></h3>
              <div role="group" aria-label={translateUi('fonts')} className="grid grid-cols-4 gap-2">
                {NAME_FONTS.map((font) => (
                  <button
                    key={font.id}
                    type="button"
                    aria-label={translateUi(font.label)}
                    title={translateUi(font.label)}
                    aria-pressed={style.font === font.id}
                    onClick={() => setStyle({ ...style, font: font.id })}
                    className={cn(TILE, 'h-16 text-heading text-text-strong', tileState(style.font === font.id))}
                  >
                    {/* Gg, as Discord shows a font: drawn in it (the name's loader brings it in) */}
                    <StyledName name="Gg" style={{ font: font.id, effect: 'solid', colors: ['#ffffff'] }} fontOnly />
                  </button>
                ))}
              </div>
            </section>

            <section className="flex flex-col gap-3">
              <h3 className={SECTION_TITLE}>{translateUi('chooseAnEffect')} <TurboBadge /></h3>
              <div role="group" aria-label={translateUi('effects')} className="grid grid-cols-4 gap-2">
                {NAME_EFFECTS.map((option) => {
                  const shown = option.id === style.effect ? style : withEffect({ ...style, colors: [] }, option.id);
                  return (
                    <button
                      key={option.id}
                      type="button"
                      aria-pressed={style.effect === option.id}
                      onClick={() => setStyle(withEffect(style, option.id))}
                      className={cn(TILE, 'h-16 px-2 text-body font-semibold', tileState(style.effect === option.id))}
                    >
                      <StyledName name={translateUi(option.label)} style={{ ...shown, font: 'default' }} motion="always" />
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="flex flex-col gap-3">
              <h3 className={SECTION_TITLE}>{translateUi('choose')} {effect.colors > 1 ? translateUi('theColours') : translateUi('theColor')} <TurboBadge /></h3>
              <ColorChoices style={style} onChange={setStyle} />
            </section>
          </div>

          <div className="hidden min-h-0 flex-col items-center justify-center gap-4 border-l border-border-subtle bg-bg-primary p-6 md:flex">
            <NamePreview user={user} style={style} theme={theme} />
            <p className="mt-auto text-caption text-text-muted">
              {translateUi('warningOnlyTheSourceAppearsOnTheServersAndTheName')}
            </p>
          </div>
        </div>

        <DialogFooter className="border-t border-border-subtle">
          {value && (
            <Button type="button" variant="quiet" className="sm:mr-auto" onClick={() => { onApply(undefined); onOpenChange(false); }}>
              {translateUi('removeStyle')}
            </Button>
          )}
          <Button type="button" variant="secondary" onClick={() => setStyle(randomNameStyle())}>
            <ShuffleIcon size={16} />
            {translateUi('surpriseMe')}
          </Button>
          <Button type="button" onClick={() => { onApply(style); onOpenChange(false); }}>{translateUi('apply')}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
