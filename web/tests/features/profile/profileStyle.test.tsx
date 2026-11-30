import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { hexToOklch } from '@/shared/lib/colorMath';
import {
  NAME_EFFECTS, NAME_FONTS, profileAccent, drawableNameStyle, drawableTheme, gummyLetterColors, profileThemeProps, profileThemeVars, sameStyle, withEffect,
  withStylePart,
} from '@/features/profile/profileStyle';
import { StyledName } from '@/features/profile/StyledName';

describe('profileStyle', () => {
  it('offers twelve fonts and the seven effects, each with presets of the right size', () => {
    expect(NAME_FONTS).toHaveLength(12);
    expect(NAME_EFFECTS.map((effect) => effect.label)).toEqual(['Sólido', 'Gradiente', 'Neon', 'Desenho', 'Pop', 'Gummy', 'Prism']);
    for (const effect of NAME_EFFECTS) {
      for (const preset of effect.presets) expect(preset.colors).toHaveLength(effect.colors);
    }
  });

  it('draws only what the server could have sent', () => {
    expect(drawableNameStyle({ font: 'pixel', effect: 'solid', colors: ['#FFFFFF'] })).toEqual({ font: 'pixel', effect: 'solid', colors: ['#ffffff'] });
    expect(drawableNameStyle({ font: 'pixel', effect: 'solid', colors: ['red'] })).toBeUndefined();
    expect(drawableNameStyle({ font: 'pixel', effect: 'prism', colors: ['#ffffff'] })).toBeUndefined();
    expect(drawableTheme({ primary: 'url(x)', accent: '#000000' })).toBeUndefined();
  });

  it('keeps a themed profile dark enough for light text', () => {
    const vars = profileThemeVars({ primary: '#fff7b0', accent: '#ffffff' }) as Record<string, string>;
    expect(hexToOklch(vars['--profile-top']!).l).toBeLessThanOrEqual(0.45);
    expect(hexToOklch(vars['--profile-bottom']!).l).toBeLessThanOrEqual(0.35);
    expect(profileThemeProps(null)).toEqual({});
  });

  it('holds the top colour past the avatar, and lends it to the Wall', () => {
    const style = { theme: { primary: '#d846bb', accent: '#431192' } };
    expect((profileThemeProps(style, '12rem').style as Record<string, string>)['--profile-hold']).toBe('12rem');
    expect(profileAccent(style, 'var(--color-avatar-green)')).toBe('#d846bb');
    expect(profileAccent(null, 'var(--color-avatar-green)')).toBe('var(--color-avatar-green)');
  });

  it('keeps the colours when switching to an effect that takes as many, and starts from a preset otherwise', () => {
    const solid = { font: 'default' as const, effect: 'solid' as const, colors: ['#123456'] };
    expect(withEffect(solid, 'neon').colors).toEqual(['#123456']);
    expect(withEffect(solid, 'prism').colors).toHaveLength(5);
  });

  it('compares styles whatever order their keys came in, and removes a part', () => {
    const theme = { primary: '#d846bb', accent: '#431192' };
    const name = { font: 'serif' as const, effect: 'solid' as const, colors: ['#ffffff'] };
    expect(sameStyle({ theme, name }, { name, theme })).toBe(true);
    expect(withStylePart({ theme }, 'theme', undefined)).toBeNull();
    expect(withStylePart({ theme }, 'name', name)).toEqual({ theme, name });
  });

  it('spreads a Gummy name\'s colours from the first letter to the last', () => {
    expect(gummyLetterColors(['#a', '#b', '#c'], 5)).toEqual(['#a', '#b', '#b', '#c', '#c']);
    expect(gummyLetterColors(['#a', '#b', '#c'], 1)).toEqual(['#a']);
  });
});

describe('StyledName', () => {
  it('draws a plain name without a style', () => {
    const { container } = render(<StyledName name="Fulana" style={null} />);
    expect(screen.getByText('Fulana')).toBeInTheDocument();
    expect(container.querySelector('.name-fx')).toBeNull();
  });

  it('names its effect for the stylesheet, and its font in the style', () => {
    render(<StyledName name="Fulana" style={{ font: 'pixel', effect: 'neon', colors: ['#c026ff'] }} motion="always" />);
    const name = screen.getByText('Fulana');
    expect(name).toHaveAttribute('data-fx', 'neon');
    expect(name).toHaveAttribute('data-motion', 'always');
    expect(name.style.fontFamily).toContain('Pixelify Sans');
  });

  it('inside a server keeps the role colour and takes only the font', () => {
    render(<StyledName name="Fulana" style={{ font: 'gothic', effect: 'prism', colors: ['#111111', '#222222', '#333333', '#444444', '#555555'] }} fontOnly color="#ff0000" />);
    const name = screen.getByText('Fulana');
    expect(name).not.toHaveAttribute('data-fx');
    expect(name.style.color).toBe('rgb(255, 0, 0)');
  });

  it('reads a Gummy name as one word while drawing each letter on its own', () => {
    const { container } = render(<StyledName name="Bia" style={{ font: 'bubble', effect: 'gummy', colors: ['#a7e8ff', '#ffc4e6', '#c8ffd4'] }} />);
    expect(screen.getByText('Bia')).toHaveClass('sr-only');
    expect(container.querySelectorAll('.name-fx-letter')).toHaveLength(3);
  });
});
