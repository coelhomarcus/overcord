import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BrushIcon, HelpIcon } from '@/shared/ui/icons';
import { importedIconNames } from '../../../../../scripts/buildIcons';

describe('custom icons', () => {
  it('cuts each help icon out with a mask of its own', () => {
    const markup = renderToStaticMarkup(<><HelpIcon /><HelpIcon /></>);
    const ids = [...markup.matchAll(/<mask id="([^"]+)"/g)].map((match) => match[1]);
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(2);
    for (const id of ids) expect(markup).toContain(`mask="url(#${id})"`);
  });

  it('takes the same size, colour and alt props as the Fluent icons', () => {
    expect(renderToStaticMarkup(<BrushIcon size={18} color="red" alt="Pincel" />))
      .toMatch(/^<svg [^>]*width="18" height="18" fill="red" viewBox="0 0 20 20"><title>Pincel<\/title><path/);
  });

  it('is left out of the generated Fluent module', () => {
    expect(importedIconNames()).not.toContain('HelpIcon');
    expect(importedIconNames()).not.toContain('BrushIcon');
  });
});
