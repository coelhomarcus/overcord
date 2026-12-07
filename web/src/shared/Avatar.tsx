import { i18n as uiI18n } from '@/shared/i18n';
import { Avatar as AvatarRoot, AvatarFallback, AvatarImage } from '@/shared/ui/primitives/avatar';
import { personInitials } from '@/shared/lib/initials';

const AVATAR_COLOR_OPTIONS = [
  { value: 'blurple', label: 'optionIndian', css: 'var(--color-avatar-indigo)' },
  { value: 'green', label: 'colorGreen', css: 'var(--color-avatar-green)' },
  { value: 'red', label: 'colorRed', css: 'var(--color-avatar-red)' },
  { value: 'fuchsia', label: null, css: 'var(--color-avatar-fuchsia)' },
  { value: 'orange', label: 'colorOrange', css: 'var(--color-avatar-orange)' },
  { value: 'purple', label: 'colorPurple', css: 'var(--color-avatar-purple)' },
  { value: 'teal', label: 'colorTeal', css: 'var(--color-avatar-teal)' },
  { value: 'blue', label: 'colorBlue', css: 'var(--color-avatar-blue)' },
] as const;

export function getAvatarColorOptions(translate = uiI18n.getFixedT(null, 'sharedUi')) {
  return AVATAR_COLOR_OPTIONS.map((color) => ({ ...color, label: color.label ? translate(color.label) : 'Fuchsia' }));
}

export type AvatarColorValue = (typeof AVATAR_COLOR_OPTIONS)[number]['value'];
export const DEFAULT_AVATAR_COLOR: AvatarColorValue = AVATAR_COLOR_OPTIONS[0].value;

const AVATAR_COLORS = AVATAR_COLOR_OPTIONS.map((color) => color.css);
const AVATAR_COLOR_BY_VALUE = new Map<string, string>(AVATAR_COLOR_OPTIONS.map((color) => [color.value, color.css]));

const HEX_COLOR_RE = /^#[0-9a-f]{6}$/i;

export function normalizeAvatarColor(value: unknown): AvatarColorValue | string | '' {
  const raw = String(value == null ? '' : value).trim();
  if (AVATAR_COLOR_BY_VALUE.has(raw)) return raw as AvatarColorValue;
  return HEX_COLOR_RE.test(raw) ? raw.toLowerCase() : '';
}

function fallbackColorFor(id: string): string {
  if (!id) return AVATAR_COLORS[0];
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}

export function colorFor(id: string, avatarColor?: string | null): string {
  const normalized = normalizeAvatarColor(avatarColor);
  if (!normalized) return fallbackColorFor(id);
  return AVATAR_COLOR_BY_VALUE.get(normalized) ?? normalized;
}

const FALLBACK_DELAY_MS = 600;

interface AvatarProps {
  id: string;
  name: string;
  avatar: string;
  avatarColor?: string | null;
  size: number;
  className?: string;
  // `poster` is the static first frame of an animated avatar. `frozen` shows
  // it instead of the live one (a call tile, until the person speaks);
  // `animateOnHover` shows it until the nearest [data-avatar-hover] ancestor
  // (a message row, a sidebar row, the chat header) is hovered, so a list
  // full of GIFs doesn't all play at once.
  poster?: string;
  frozen?: boolean;
  animateOnHover?: boolean;
}

export function Avatar({ id, name, avatar, avatarColor, size, className, poster, frozen, animateOnHover }: AvatarProps) {
  const hasStill = !!poster && poster !== avatar;
  const stillUntilHover = !!animateOnHover && hasStill && !frozen;
  const src = (frozen || stillUntilHover) && hasStill ? poster : avatar;
  return (
    <AvatarRoot style={{ width: size, height: size }} className={className}>
      {src && <AvatarImage src={src} alt="" />}
      {/* with a picture, the initials wait: a remounted row (scrolling the
          virtualized chat) would otherwise flash them for the frames even a
          cached image takes to decode, which on a phone is visible */}
      <AvatarFallback
        delay={src ? FALLBACK_DELAY_MS : undefined}
        className="select-none font-bold text-white"
        style={{ background: colorFor(id, avatarColor), fontSize: Math.round(size * 0.4) }}
      >
        {personInitials(name)}
      </AvatarFallback>
      {/* laid over the still frame and hidden by CSS until hovered (see
          index.css); lazy, so a GIF nobody hovers is never downloaded */}
      {stillUntilHover && <img src={avatar} alt="" loading="lazy" decoding="async" data-avatar-live className="absolute inset-0 aspect-square size-full rounded-full object-cover" />}
    </AvatarRoot>
  );
}
