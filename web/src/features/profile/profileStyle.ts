import type { TFunction } from 'i18next';
import type { en } from '@/shared/i18n/locales/en';
import type { CSSProperties } from 'react';
import { hexToOklch, parseHex, withMaxLightness, withMinLightness } from '@/shared/lib/colorMath';
import type { NameEffect, NameFont, NameStyle, ProfileStyle, ProfileTheme } from '@/shared/types/protocol';

// Turbo's profile customization, as this app draws it: the display name's fonts and effects with their
// ready-made colours, and the profile theme. The server keeps the same ids and colour counts
// (server/src/modules/profile/profileStyle.ts) and refuses anything else.

type ProfileLabel = keyof typeof en.profile;
type TranslateProfile = TFunction<'profile'>;

export interface NameFontInfo {
  id: NameFont;
  label: ProfileLabel;
  /** the CSS family, with the app's own font behind it while it loads */
  family: string;
  weight: number;
  /** loads the font's stylesheet; the default one is always there */
  load?: () => Promise<unknown>;
}

const fallback = (family: string) => `"${family}", var(--font-sans)`;

/** Twelve fonts, in the order the picker shows them. Only the Latin subset is loaded, the first time a
 * name in that font is drawn: Portuguese needs nothing else. */
export const NAME_FONTS: readonly NameFontInfo[] = [
  { id: 'default', label: 'defaultFont', family: 'var(--font-sans)', weight: 700 },
  { id: 'serif', label: 'serifFont', family: fallback('Lora'), weight: 700, load: () => import('@fontsource/lora/latin-700.css') },
  { id: 'bubble', label: 'bubbleFont', family: fallback('Chewy'), weight: 400, load: () => import('@fontsource/chewy/latin-400.css') },
  { id: 'brush', label: 'brushFont', family: fallback('Lobster'), weight: 400, load: () => import('@fontsource/lobster/latin-400.css') },
  { id: 'rounded', label: 'roundedFont', family: fallback('Comfortaa'), weight: 700, load: () => import('@fontsource/comfortaa/latin-700.css') },
  { id: 'condensed', label: 'condensedFont', family: fallback('Oswald'), weight: 600, load: () => import('@fontsource/oswald/latin-600.css') },
  { id: 'pixel', label: 'pixelFont', family: fallback('Pixelify Sans'), weight: 600, load: () => import('@fontsource/pixelify-sans/latin-600.css') },
  { id: 'classic', label: 'classicFont', family: fallback('Playfair Display'), weight: 700, load: () => import('@fontsource/playfair-display/latin-700.css') },
  { id: 'heavy', label: 'heavyFont', family: fallback('Archivo Black'), weight: 400, load: () => import('@fontsource/archivo-black/latin-400.css') },
  { id: 'tech', label: 'techFont', family: fallback('Orbitron'), weight: 700, load: () => import('@fontsource/orbitron/latin-700.css') },
  { id: 'gothic', label: 'gothicFont', family: fallback('Pirata One'), weight: 400, load: () => import('@fontsource/pirata-one/latin-400.css') },
  { id: 'script', label: 'scriptFont', family: fallback('Dancing Script'), weight: 700, load: () => import('@fontsource/dancing-script/latin-700.css') },
];

const FONT_BY_ID = new Map(NAME_FONTS.map((font) => [font.id, font]));
export const fontInfo = (id: NameFont): NameFontInfo => FONT_BY_ID.get(id) ?? NAME_FONTS[0]!;

const loading = new Map<NameFont, Promise<unknown>>();
/** Starts loading a font's stylesheet once; the browser redraws the name when it arrives. */
export function loadNameFont(id: NameFont): void {
  const font = FONT_BY_ID.get(id);
  if (!font?.load || loading.has(id)) return;
  // a failed load leaves the name in the app's font, and the next name drawn in it tries again
  loading.set(id, font.load().catch(() => loading.delete(id)));
}

export interface ColorSet { label: ProfileLabel; colors: string[] }

export interface NameEffectInfo {
  id: NameEffect;
  label: ProfileLabel;
  /** how many colours it paints with, as the server counts them */
  colors: number;
  /** what a colour slot is called, for a screen reader */
  slotLabel: (index: number, translate: TranslateProfile) => string;
  presets: readonly ColorSet[];
}

const SINGLE: readonly ColorSet[] = [
  { label: 'violet', colors: ['#7c3aed'] },
  { label: 'green', colors: ['#22e07a'] },
  { label: 'blue', colors: ['#1d9bf0'] },
  { label: 'magenta', colors: ['#c026ff'] },
  { label: 'carmine', colors: ['#e0004f'] },
  { label: 'red', colors: ['#ff3b1f'] },
  { label: 'gold', colors: ['#d4a514'] },
];
const singleSlot = (_index: number, translate: TranslateProfile) => translate('optionNameColor');

export const NAME_EFFECTS: readonly NameEffectInfo[] = [
  { id: 'solid', label: 'solidEffect', colors: 1, slotLabel: singleSlot, presets: SINGLE },
  {
    id: 'gradient', label: 'gradientEffect', colors: 2, slotLabel: (index, translate) => translate(index === 0 ? 'gradientStart' : 'gradientEnd'),
    presets: [
      { label: 'cottonCandy', colors: ['#ff5fa2', '#ffb86b'] },
      { label: 'ocean', colors: ['#7a5cff', '#2bd2ff'] },
      { label: 'mint', colors: ['#22e07a', '#00b3ff'] },
      { label: 'fire', colors: ['#ff3b1f', '#ffd23f'] },
      { label: 'orchid', colors: ['#c026ff', '#ff5fa2'] },
      { label: 'aurora', colors: ['#5865f2', '#eb459e'] },
      { label: 'lagoon', colors: ['#00f5d4', '#9b5de5'] },
    ],
  },
  { id: 'neon', label: 'neonEffect', colors: 1, slotLabel: (_index, translate) => translate('glowColor'), presets: SINGLE },
  { id: 'toon', label: 'toonEffect', colors: 1, slotLabel: singleSlot, presets: SINGLE },
  { id: 'pop', label: 'popEffect', colors: 1, slotLabel: singleSlot, presets: SINGLE },
  {
    id: 'gummy', label: 'gummyEffect', colors: 3, slotLabel: (index, translate) => translate('letterColor', { number: index + 1 }),
    presets: [
      { label: 'cloud', colors: ['#a7e8ff', '#ffc4e6', '#c8ffd4'] },
      { label: 'bubblegum', colors: ['#ff7ab6', '#ffb3d9', '#ff8fab'] },
      { label: 'peach', colors: ['#ffb36b', '#ff8f8f', '#ffd08a'] },
      { label: 'lemon', colors: ['#c5f36b', '#7ee081', '#f9f871'] },
      { label: 'ice', colors: ['#86e3ff', '#9b8cff', '#7ad7ff'] },
      { label: 'lavender', colors: ['#c88bff', '#ff9bd6', '#a68bff'] },
      { label: 'berries', colors: ['#ff5f6d', '#c471ed', '#7f7fd5'] },
    ],
  },
  {
    id: 'prism', label: 'prismEffect', colors: 5, slotLabel: (index, translate) => translate('rainbowColor', { number: index + 1 }),
    presets: [
      { label: 'rainbow', colors: ['#ff4d4d', '#ffb84d', '#f9f871', '#4dff88', '#4da6ff'] },
      { label: 'pastel', colors: ['#ffadad', '#ffd6a5', '#fdffb6', '#caffbf', '#a0c4ff'] },
      { label: 'embers', colors: ['#7a0000', '#c1121f', '#ff3d00', '#ff8a00', '#ffd000'] },
    ],
  },
];

const EFFECT_BY_ID = new Map(NAME_EFFECTS.map((effect) => [effect.id, effect]));
export const effectInfo = (id: NameEffect): NameEffectInfo => EFFECT_BY_ID.get(id) ?? NAME_EFFECTS[0]!;

/** The colours a style paints with, kept to hexes and to as many as its effect takes: they go into CSS. */
function safeColors(style: NameStyle): string[] | null {
  const colors = style.colors.map((color) => parseHex(color));
  return colors.length === effectInfo(style.effect).colors && colors.every((color) => color !== null) ? colors as string[] : null;
}

/** A name style this app can draw, or undefined: anything the server would not have sent is ignored. */
export function drawableNameStyle(style: NameStyle | null | undefined): NameStyle | undefined {
  if (!style || !FONT_BY_ID.has(style.font) || !EFFECT_BY_ID.has(style.effect) || !Array.isArray(style.colors)) return undefined;
  const colors = safeColors(style);
  return colors ? { ...style, colors } : undefined;
}

/** A theme this app can draw, or undefined. */
export function drawableTheme(theme: ProfileTheme | null | undefined): ProfileTheme | undefined {
  const primary = parseHex(theme?.primary ?? '');
  const accent = parseHex(theme?.accent ?? '');
  return primary && accent ? { primary, accent } : undefined;
}

/** A darker shade of `hex`, for the outline and the shadow an effect draws behind the letters. */
function shade(hex: string): string {
  const { l } = hexToOklch(hex);
  return withMaxLightness(hex, Math.max(0.18, l - 0.28));
}

/** The CSS variables `.name-fx` reads (styles/index.css), for a style already made drawable. */
export function nameStyleVars(style: NameStyle): CSSProperties {
  const font = fontInfo(style.font);
  const [first = '#ffffff'] = style.colors;
  const vars: Record<string, string | number> = {
    fontFamily: font.family,
    fontWeight: font.weight,
    '--name-c0': first,
    '--name-dark': shade(first),
  };
  if (style.effect === 'gradient') vars['--name-fill'] = `linear-gradient(90deg, ${style.colors.join(', ')})`;
  // twice round the colours on a tile twice as wide as the name, so sliding it one width loops seamlessly
  if (style.effect === 'prism') vars['--name-fill'] = `linear-gradient(90deg, ${[...style.colors, ...style.colors, first].join(', ')})`;
  return vars as CSSProperties;
}

/** The colour of each letter of a Gummy name: the three colours spread across it, start to end. */
export function gummyLetterColors(colors: readonly string[], count: number): string[] {
  if (count <= 0) return [];
  const stops = colors.length ? colors : ['#ffffff'];
  return Array.from({ length: count }, (_, index) => stops[Math.round((count === 1 ? 0 : index / (count - 1)) * (stops.length - 1))]!);
}

export const DEFAULT_NAME_STYLE: NameStyle = { font: 'default', effect: 'solid', colors: [...SINGLE[0]!.colors] };

/** The style a new effect starts from: the colours it had, if it paints with as many, else its first preset. */
export function withEffect(style: NameStyle, effect: NameEffect): NameStyle {
  const info = effectInfo(effect);
  return { ...style, effect, colors: style.colors.length === info.colors ? style.colors : [...info.presets[0]!.colors] };
}

// ---- profile theme ----

export const THEME_PRESETS: readonly { label: ProfileLabel; theme: ProfileTheme }[] = [
  { label: 'grape', theme: { primary: '#d846bb', accent: '#431192' } },
  { label: 'ocean', theme: { primary: '#2bd2ff', accent: '#1b3a8a' } },
  { label: 'sunset', theme: { primary: '#ff8a3d', accent: '#7a1f2b' } },
  { label: 'forest', theme: { primary: '#3ee08f', accent: '#0f3d3a' } },
  { label: 'honey', theme: { primary: '#ffc23f', accent: '#6b3200' } },
  { label: 'galaxy', theme: { primary: '#9b8cff', accent: '#1d1446' } },
  { label: 'cherry', theme: { primary: '#ff5f6d', accent: '#3a0d2e' } },
  { label: 'steel', theme: { primary: '#b8c2d6', accent: '#232833' } },
];

// The profile is always dark when themed, whatever the app's theme: its top is the first colour taken down
// to this lightness at most, its bottom the second colour a little darker still, so light text reads on both.
const THEME_TOP_MAX_LIGHTNESS = 0.44;
const THEME_BOTTOM_MAX_LIGHTNESS = 0.34;
// the main button (Mensagem) is the first colour, kept between these so white text reads on it
const THEME_BUTTON_MIN = 0.5;
const THEME_BUTTON_MAX = 0.62;

/** The CSS variables `.profile-theme` reads (styles/index.css), for a theme already made drawable. */
export function profileThemeVars(theme: ProfileTheme): CSSProperties {
  const button = withMinLightness(withMaxLightness(theme.primary, THEME_BUTTON_MAX), THEME_BUTTON_MIN);
  return {
    '--profile-top': withMaxLightness(theme.primary, THEME_TOP_MAX_LIGHTNESS),
    '--profile-bottom': withMaxLightness(theme.accent, THEME_BOTTOM_MAX_LIGHTNESS),
    '--profile-button': button,
    '--profile-link': withMinLightness(theme.primary, 0.78),
  } as CSSProperties;
}

/** What a container needs to be painted in a profile's theme: its class and variables, or nothing.
 * `hold` is how far down the top colour holds before the gradient starts, a CSS length just past the
 * avatar, so the ring around it matches the surface behind. */
export function profileThemeProps(style: ProfileStyle | null | undefined, hold?: string): { className?: string; style?: CSSProperties } {
  const theme = drawableTheme(style?.theme);
  if (!theme) return {};
  return { className: 'profile-theme', style: { ...profileThemeVars(theme), ...(hold ? { '--profile-hold': hold } : {}) } as CSSProperties };
}

// How far each surface holds the top colour: its banner (16:9 of its width) and the avatar hanging below it.
export const THEME_HOLD = {
  /** the profile modal and editor: the card column is 26rem wide, the whole screen on a phone */
  profile: 'calc(min(100vw, 26rem) * 9 / 16 + 6rem)',
  /** the server member card, 300px wide */
  popout: 'calc(300px * 9 / 16 + 5.5rem)',
  /** the panel beside a DM, 332px wide */
  panel: 'calc(332px * 9 / 16 + 6rem)',
  /** the status menu's card, 20rem wide */
  status: 'calc(20rem * 9 / 16 + 6rem)',
} as const;

// ---- the editor's "Surpreenda-me" ----

const pick = <T,>(items: readonly T[]): T => items[Math.floor(Math.random() * items.length)]!;

export function randomNameStyle(): NameStyle {
  const effect = pick(NAME_EFFECTS);
  return { font: pick(NAME_FONTS).id, effect: effect.id, colors: [...pick(effect.presets).colors] };
}

export function randomTheme(): ProfileTheme {
  return { ...pick(THEME_PRESETS).theme };
}

/** The style with `part` replaced (or removed with undefined), null once nothing is left: what a save sends. */
export function withStylePart<K extends keyof ProfileStyle>(style: ProfileStyle | null, part: K, value: ProfileStyle[K] | undefined): ProfileStyle | null {
  const next: ProfileStyle = { ...style };
  if (value === undefined) delete next[part];
  else next[part] = value;
  return next.theme || next.name ? next : null;
}

// part by part and field by field, so the order the keys arrived in does not matter
const themeKey = (theme: ProfileTheme | undefined) => (theme ? `${theme.primary}|${theme.accent}` : '');
const nameKey = (name: NameStyle | undefined) => (name ? `${name.font}|${name.effect}|${name.colors.join(',')}` : '');

export function sameStyle(a: ProfileStyle | null | undefined, b: ProfileStyle | null | undefined): boolean {
  return themeKey(a?.theme) === themeKey(b?.theme) && nameKey(a?.name) === nameKey(b?.name);
}
