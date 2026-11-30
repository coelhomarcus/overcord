import { useEffect, type CSSProperties } from 'react';
import type { NameStyle } from '@/shared/types/protocol';
import { cn } from '@/shared/lib/utils';
import { drawableNameStyle, fontInfo, gummyLetterColors, loadNameFont, nameStyleVars } from './profileStyle';

/** When an animated effect moves: always (a profile, the editor), only while it or what holds it is under
 * the pointer (a row in a list, a message), or never. Reduced motion stops all of them. */
export type NameMotion = 'always' | 'hover' | 'none';

const segmenter = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter('pt-BR', { granularity: 'grapheme' }) : null;
const graphemes = (text: string): string[] => (segmenter ? Array.from(segmenter.segment(text), (part) => part.segment) : Array.from(text));

/** A display name in its owner's Turbo style (font, effect and colours), or as plain text without one.
 * `fontOnly` keeps the colour the name already has (a server role's) and changes just the font, as
 * Discord does inside servers. The effects themselves are drawn by `.name-fx` in styles/index.css. */
export function StyledName({ name, style, motion = 'hover', fontOnly, className, color, 'aria-hidden': ariaHidden }: {
  name: string;
  style: NameStyle | null | undefined;
  motion?: NameMotion;
  fontOnly?: boolean;
  className?: string;
  /** the colour without a style, or with `fontOnly` (a role's) */
  color?: string;
  /** a copy of a name read elsewhere (the field it is drawn over) */
  'aria-hidden'?: boolean;
}) {
  const drawable = drawableNameStyle(style);
  const font = drawable?.font;
  useEffect(() => { if (font) loadNameFont(font); }, [font]);

  if (!drawable) return <span aria-hidden={ariaHidden} className={className} style={color ? { color } : undefined}>{name}</span>;
  if (fontOnly) {
    const info = fontInfo(drawable.font);
    return <span aria-hidden={ariaHidden} className={cn('name-fx', className)} style={{ fontFamily: info.family, fontWeight: info.weight, color }}>{name}</span>;
  }

  const vars = nameStyleVars(drawable);
  if (drawable.effect === 'gummy') {
    const letters = graphemes(name);
    const colors = gummyLetterColors(drawable.colors, letters.length);
    // each letter grows and shrinks a moment after the one before it; read as one word, not letter by letter
    return (
      <span aria-hidden={ariaHidden} className={cn('name-fx', className)} data-fx="gummy" data-motion={motion} style={vars}>
        {!ariaHidden && <span className="sr-only">{name}</span>}
        <span aria-hidden>
          {letters.map((letter, index) => (
            <span key={index} className="name-fx-letter" style={{ color: colors[index], '--i': index } as CSSProperties}>{letter === ' ' ? ' ' : letter}</span>
          ))}
        </span>
      </span>
    );
  }
  return <span aria-hidden={ariaHidden} className={cn('name-fx', className)} data-fx={drawable.effect} data-motion={motion} style={vars}>{name}</span>;
}
