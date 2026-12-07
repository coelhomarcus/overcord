import { useTranslation } from 'react-i18next';
import { useState } from 'react';
import { ArrowLeftIcon, CaretDoubleLeftIcon, LockSimpleIcon, PlusIcon, ProhibitIcon, ShuffleIcon } from '@/shared/ui/icons';
import { Button } from '@/shared/ui/primitives/button';
import { ColorPicker, type ColorPreset } from '@/shared/ui/ColorPicker';
import { contrastOn } from '@/shared/lib/colorMath';
import { cn } from '@/shared/lib/utils';
import type { NameStyle, ProfileStyle, ProfileTheme } from '@/shared/types/protocol';
import { TurboBadge } from '@/features/turbo/TurboBadge';
import { TurboIcon } from '@/features/turbo/TurboIcon';
import { TURBO_NAME } from '@/features/turbo/turboText';
import { NameStyleDialog, type NameStylePreviewUser } from './NameStyleDialog';
import { ProfileColorPicker } from './ProfileColorPicker';
import { THEME_PRESETS, drawableNameStyle, drawableTheme, randomNameStyle, randomTheme, withStylePart } from './profileStyle';
import { StyledName } from './StyledName';

const SECTION = 'flex flex-col gap-2';
const SECTION_TITLE = 'flex items-center gap-2 text-label font-semibold text-text-strong';

// laid out on the border box: inside it, the gradient repeats under the border and its bottom edge shows the top colour
const themeGradient = (theme: ProfileTheme) => `linear-gradient(180deg, ${theme.primary}, ${theme.accent}) border-box`;

/** One end of the theme's gradient: a ring on the box that opens the colour picker. */
function ThemeHandle({ label, color, presets, disabled, onChange }: { label: string; color: string; presets: ColorPreset[]; disabled?: boolean; onChange: (color: string) => void }) {
  return (
    <ColorPicker
      value={color}
      presets={presets}
      fallback={color}
      disabled={disabled}
      triggerLabel={`${label}: ${color.toUpperCase()}`}
      triggerClassName="size-7 rounded-lg border-2 border-white shadow-[0_0_0_1px_rgb(0_0_0/0.4),0_2px_6px_rgb(0_0_0/0.35)] transition-transform hover:scale-110 focus-ring disabled:opacity-60"
      onChange={(next) => { if (next) onChange(next); }}
    >
      <span aria-hidden className="block size-full rounded-[5px]" style={{ background: color }} />
    </ColorPicker>
  );
}

function ThemeEditor({ theme, disabled, onChange }: { theme: ProfileTheme | undefined; disabled?: boolean; onChange: (theme: ProfileTheme | undefined) => void }) {
  const { t: translateUi } = useTranslation('profile');
  const presets = (side: keyof ProfileTheme): ColorPreset[] =>
    THEME_PRESETS.map(({ label, theme }) => ({ value: theme[side], label: translateUi(label), hex: theme[side] }));
  if (!theme) {
    return (
      <button
        type="button"
        disabled={disabled}
        onClick={() => onChange({ ...THEME_PRESETS[0]!.theme })}
        className="flex h-28 w-full flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-border-strong bg-bg-tertiary text-label font-medium text-text-secondary transition-colors hover:bg-fill-hover hover:text-text-primary focus-ring disabled:opacity-60"
      >
        <PlusIcon size={18} aria-hidden />
        {translateUi('addTheme')}
      </button>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      {/* the gradient as the profile draws it, with a handle at each end, as in Discord */}
      <div
        className="relative flex h-28 flex-col items-center justify-between rounded-lg border border-border-strong py-2.5"
        style={{ background: themeGradient(theme) }}
      >
        <ThemeHandle label={translateUi('topColour')} color={theme.primary} presets={presets('primary')} disabled={disabled} onChange={(primary) => onChange({ ...theme, primary })} />
        <ThemeHandle label={translateUi('bottomColor')} color={theme.accent} presets={presets('accent')} disabled={disabled} onChange={(accent) => onChange({ ...theme, accent })} />
      </div>
      <div role="group" aria-label={translateUi('themePresets')} className="flex flex-wrap gap-1.5">
        <button
          type="button"
          aria-label={translateUi('removeTheme')}
          title={translateUi('removeTheme')}
          disabled={disabled}
          onClick={() => onChange(undefined)}
          className="flex size-7 items-center justify-center rounded-full border border-border-strong text-text-muted transition-colors hover:text-text-primary focus-ring disabled:opacity-60"
        >
          <ProhibitIcon size={14} />
        </button>
        {THEME_PRESETS.map((preset) => {
          const selected = preset.theme.primary === theme.primary && preset.theme.accent === theme.accent;
          return (
            <button
              key={preset.label}
              type="button"
              aria-label={translateUi('useThemeLabel', { label: translateUi(preset.label) })}
              title={translateUi(preset.label)}
              aria-pressed={selected}
              disabled={disabled}
              onClick={() => onChange({ ...preset.theme })}
              className={cn('size-7 rounded-full transition-transform hover:scale-110 focus-ring disabled:opacity-60', selected && 'ring-2 ring-text-strong ring-offset-2 ring-offset-bg-modal')}
              style={{ background: themeGradient(preset.theme), color: contrastOn(preset.theme.primary) }}
            />
          );
        })}
      </div>
    </div>
  );
}

/** The column beside the profile editor where Turbo's customization lives, as Discord's profile editor has
 * it: the banner colour for everyone; the theme and the name style with Turbo. Without Turbo those two
 * open a preview instead: they can be tried on the profile, never saved, with a way to subscribe. */
export function ProfileCustomizePanel({
  user, avatarColor, onAvatarColorChange, style, onStyleChange, disabled, turbo, previewing, onStartPreview, onExitPreview, onCollapse, className,
}: {
  user: NameStylePreviewUser;
  avatarColor: string;
  onAvatarColorChange: (value: string) => void;
  /** the style shown on the profile: the draft with Turbo, the preview without */
  style: ProfileStyle | null;
  onStyleChange: (style: ProfileStyle | null) => void;
  disabled?: boolean;
  turbo: boolean;
  previewing: boolean;
  onStartPreview: () => void;
  onExitPreview: () => void;
  /** folds the column away (wide screens only, where it is a column of its own) */
  onCollapse?: () => void;
  className?: string;
}) {
  const { t: translateUi } = useTranslation('profile');
  const [nameDialogOpen, setNameDialogOpen] = useState(false);
  const unlocked = turbo || previewing;
  const theme = drawableTheme(style?.theme);
  const nameStyle = drawableNameStyle(style?.name);

  const setTheme = (next: ProfileTheme | undefined) => onStyleChange(withStylePart(style, 'theme', next));
  const setName = (next: NameStyle | undefined) => onStyleChange(withStylePart(style, 'name', next));
  // without Turbo, reaching for either one is how the preview starts
  function unlock(then?: () => void) {
    if (!unlocked) onStartPreview();
    then?.();
  }
  const surprise = () => unlock(() => onStyleChange({ theme: randomTheme(), name: randomNameStyle() }));

  return (
    <aside aria-label={translateUi('customizeProfile')} className={cn('flex min-h-0 flex-col', className)}>
      <div className="scrollbar-none flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-4">
        {previewing ? (
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <Button type="button" variant="ghost" size="icon-sm" aria-label={translateUi('exitPreview')} onClick={onExitPreview}>
                <ArrowLeftIcon size={18} />
              </Button>
              <h2 className="text-body font-semibold text-text-strong">{translateUi('priorTo')} {TURBO_NAME}</h2>
            </div>
            <p className="text-label text-text-secondary">{translateUi('youReLookingAtAPreviewOfHowYourProfileCould')} {TURBO_NAME}.</p>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-body font-semibold text-text-strong">{translateUi('customizeProfile')}</h2>
            {onCollapse && (
              <Button type="button" variant="ghost" size="icon-sm" aria-label={translateUi('collectCustomization')} onClick={onCollapse}>
                <CaretDoubleLeftIcon size={16} />
              </Button>
            )}
          </div>
        )}

        {unlocked && (
          <Button type="button" variant="secondary" disabled={disabled} onClick={surprise}>
            <ShuffleIcon size={16} />
            {translateUi('surpriseMe2')}
          </Button>
        )}

        <section className={SECTION}>
          <h3 className={SECTION_TITLE}>{translateUi('trackColor')}</h3>
          <ProfileColorPicker wide userId={user.id} value={avatarColor} disabled={disabled} onChange={onAvatarColorChange} />
          <p className="text-caption text-text-muted">{translateUi('itShowsUpWhenThereSNoBannerAndInYour')}</p>
        </section>

        <section className={SECTION}>
          <h3 className={SECTION_TITLE}>{translateUi('shownNameStyle')} <TurboBadge /></h3>
          <button
            type="button"
            disabled={disabled}
            onClick={() => unlock(() => setNameDialogOpen(true))}
            aria-label={translateUi('changeDisplayedNameStyleValue1', { value1: nameStyle ? '' : translateUi('none') })}
            className="flex h-14 w-full items-center justify-center rounded-lg border border-border-strong bg-bg-tertiary px-3 text-title font-bold text-text-strong transition-colors hover:bg-fill-hover focus-ring disabled:opacity-60"
          >
            <StyledName name={user.displayName} style={nameStyle} motion="always" className="truncate" />
          </button>
          {!unlocked && <p className="text-caption text-text-muted">{translateUi('tryFontsAndEffectsOnYourName')}</p>}
        </section>

        <section className={SECTION}>
          <h3 className={SECTION_TITLE}>{translateUi('profileTheme')} <TurboBadge /></h3>
          {unlocked ? (
            <ThemeEditor theme={theme} disabled={disabled} onChange={setTheme} />
          ) : (
            <button
              type="button"
              onClick={() => unlock(() => setTheme({ ...THEME_PRESETS[0]!.theme }))}
              aria-label={translateUi('tryAProfileTheme')}
              className="relative h-28 w-full overflow-hidden rounded-lg border border-border-strong transition-[filter] hover:brightness-110 focus-ring"
              style={{ background: themeGradient(THEME_PRESETS[0]!.theme) }}
            >
              <span aria-hidden className="absolute inset-0 flex items-center justify-center bg-black/35 text-white">
                <LockSimpleIcon size={20} />
              </span>
            </button>
          )}
          {!unlocked && <p className="text-caption text-text-muted">{translateUi('twoColorsTopToBottomAllOverYourProfile')}</p>}
        </section>
      </div>

      {!turbo && !previewing && (
        <div className="turbo-panel flex flex-none flex-col items-center gap-3 border-t border-border-subtle px-4 pt-5 pb-4 text-center text-white">
          <span className="flex size-8 items-center justify-center rounded-full bg-black/40 ring-1 ring-white/20"><LockSimpleIcon size={16} /></span>
          <p className="text-body font-semibold">{translateUi('makeYourProfileYourOwnWith')} {TURBO_NAME}</p>
          <Button type="button" className="turbo-fill w-full border-0 font-semibold text-white hover:brightness-110" onClick={onStartPreview}>
            <TurboIcon size={16} onColor />
            {translateUi('priorTo')} {TURBO_NAME}
          </Button>
        </div>
      )}

      <NameStyleDialog
        open={nameDialogOpen}
        onOpenChange={setNameDialogOpen}
        value={nameStyle}
        theme={theme}
        user={user}
        onApply={setName}
      />
    </aside>
  );
}
