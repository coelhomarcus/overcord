import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { sameProfileStyle, sanitizeProfileStyle, visibleProfileStyle } from '../../../src/modules/profile/profileStyle.js';

const theme = { primary: '#D846BB', accent: '#431192' };

describe('sanitizeProfileStyle', () => {
  test('keeps a theme and a name style, colours in lowercase', () => {
    assert.deepEqual(
      sanitizeProfileStyle({ theme, name: { font: 'pixel', effect: 'gradient', colors: ['#FFFFFF', '#000000'] } }),
      { theme: { primary: '#d846bb', accent: '#431192' }, name: { font: 'pixel', effect: 'gradient', colors: ['#ffffff', '#000000'] } },
    );
  });

  test('a name style needs exactly as many colours as its effect paints with', () => {
    assert.equal(sanitizeProfileStyle({ name: { font: 'default', effect: 'prism', colors: ['#ffffff'] } }), null);
    assert.equal(sanitizeProfileStyle({ name: { font: 'default', effect: 'solid', colors: ['#ffffff', '#000000'] } }), null);
    assert.ok(sanitizeProfileStyle({ name: { font: 'default', effect: 'prism', colors: ['#111111', '#222222', '#333333', '#444444', '#555555'] } }));
  });

  test('drops an unknown font or effect, a colour that is not a hex, and anything else', () => {
    assert.equal(sanitizeProfileStyle({ name: { font: 'comic-sans', effect: 'solid', colors: ['#ffffff'] } }), null);
    assert.equal(sanitizeProfileStyle({ name: { font: 'default', effect: 'blink', colors: ['#ffffff'] } }), null);
    assert.equal(sanitizeProfileStyle({ name: { font: 'default', effect: 'solid', colors: ['red'] } }), null);
    assert.equal(sanitizeProfileStyle({ theme: { primary: 'url(x)', accent: '#000000' } }), null);
    assert.equal(sanitizeProfileStyle('theme'), null);
    assert.deepEqual(sanitizeProfileStyle({ theme, name: { font: 'nope' }, extra: true }), { theme: { primary: '#d846bb', accent: '#431192' } });
  });

  test('compares styles by what they keep', () => {
    assert.ok(sameProfileStyle({ theme }, { theme: { primary: '#d846bb', accent: '#431192' } }));
    assert.ok(!sameProfileStyle({ theme }, null));
  });
});

describe('visibleProfileStyle', () => {
  const style = { theme };
  test('shows the style only while Turbo lasts', () => {
    const now = Date.UTC(2026, 10, 30);
    assert.equal(visibleProfileStyle(style, new Date(now + 1000), now), style);
    assert.equal(visibleProfileStyle(style, now - 1, now), null);
    assert.equal(visibleProfileStyle(style, null, now), null);
    assert.equal(visibleProfileStyle(null, now + 1000, now), null);
  });
});
