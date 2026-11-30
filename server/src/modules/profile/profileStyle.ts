// Turbo's profile customization: a theme (two colours the whole profile is painted in, top to bottom)
// and a display name style (a font, an effect and the effect's colours). Kept in sync with
// web/src/features/profile/profileStyle.ts, which draws them (no shared package between server and web).

export const NAME_FONTS = [
  'default', 'serif', 'bubble', 'brush', 'rounded', 'condensed', 'pixel', 'classic', 'heavy', 'tech', 'gothic', 'script',
] as const;
export type NameFont = (typeof NAME_FONTS)[number];

/** Each effect and how many colours it is painted with. */
export const NAME_EFFECT_COLORS = { solid: 1, gradient: 2, neon: 1, toon: 1, pop: 1, gummy: 3, prism: 5 } as const;
export type NameEffect = keyof typeof NAME_EFFECT_COLORS;

export interface ProfileTheme { primary: string; accent: string }
export interface NameStyle { font: NameFont; effect: NameEffect; colors: string[] }

/** What an account chose. Either part may be missing: the profile then looks as it does without Turbo. */
export interface ProfileStyle { theme?: ProfileTheme; name?: NameStyle }

const HEX_COLOR_RE = /^#[0-9a-f]{6}$/i;
const hex = (value: unknown): string | null => (typeof value === 'string' && HEX_COLOR_RE.test(value) ? value.toLowerCase() : null);
const isFont = (value: unknown): value is NameFont => (NAME_FONTS as readonly unknown[]).includes(value);
const isEffect = (value: unknown): value is NameEffect => typeof value === 'string' && Object.hasOwn(NAME_EFFECT_COLORS, value);

function sanitizeTheme(value: unknown): ProfileTheme | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const theme = value as Record<string, unknown>;
  const primary = hex(theme.primary);
  const accent = hex(theme.accent);
  return primary && accent ? { primary, accent } : undefined;
}

function sanitizeName(value: unknown): NameStyle | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const name = value as Record<string, unknown>;
  if (!isFont(name.font) || !isEffect(name.effect) || !Array.isArray(name.colors)) return undefined;
  const colors = name.colors.map(hex);
  // exactly as many colours as the effect paints with, every one a hex: anything else is not a style this
  // client could have sent
  if (colors.length !== NAME_EFFECT_COLORS[name.effect] || colors.some((color) => color === null)) return undefined;
  return { font: name.font, effect: name.effect, colors: colors as string[] };
}

/** The style as stored: its valid parts, or null when none is left. */
export function sanitizeProfileStyle(value: unknown): ProfileStyle | null {
  if (!value || typeof value !== 'object') return null;
  const style = value as Record<string, unknown>;
  const theme = sanitizeTheme(style.theme);
  const name = sanitizeName(style.name);
  if (!theme && !name) return null;
  return { ...(theme ? { theme } : {}), ...(name ? { name } : {}) };
}

export function sameProfileStyle(a: ProfileStyle | null, b: ProfileStyle | null): boolean {
  return JSON.stringify(sanitizeProfileStyle(a)) === JSON.stringify(sanitizeProfileStyle(b));
}

/** What everyone is shown of a stored style: all of it while the account holds Turbo, nothing after.
 * The choice itself is kept, so it comes back with the next Turbo. */
export function visibleProfileStyle(style: ProfileStyle | null, turboUntil: Date | number | null, now = Date.now()): ProfileStyle | null {
  if (!style || turboUntil === null) return null;
  const until = typeof turboUntil === 'number' ? turboUntil : turboUntil.getTime();
  return until > now ? style : null;
}
