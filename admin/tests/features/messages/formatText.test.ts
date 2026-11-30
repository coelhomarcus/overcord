import { describe, expect, it } from 'vitest';
import { fenceSelection, prefixLines, wrapSelection } from '@/features/messages/formatText';

const at = (value: string, start: number, end = start) => ({ value, start, end });

describe('wrapSelection', () => {
  it('wraps the selected words and keeps them selected', () => {
    expect(wrapSelection(at('Olá mundo', 4, 9), '**', 'texto')).toEqual({ value: 'Olá **mundo**', start: 6, end: 11 });
  });

  it('inserts a selected placeholder when nothing is selected', () => {
    expect(wrapSelection(at('Olá ', 4), '*', 'texto')).toEqual({ value: 'Olá *texto*', start: 5, end: 10 });
  });

  it('unwraps text the markers already surround', () => {
    expect(wrapSelection(at('Olá **mundo**', 6, 11), '**', 'texto')).toEqual({ value: 'Olá mundo', start: 4, end: 9 });
    expect(wrapSelection(at('Olá ~~mundo~~', 4, 13), '~~', 'texto')).toEqual({ value: 'Olá mundo', start: 4, end: 9 });
  });
});

describe('prefixLines', () => {
  it('turns every touched line into a list item', () => {
    expect(prefixLines(at('um\ndois\ntrês', 1, 6), 'bullet').value).toBe('- um\n- dois\ntrês');
    expect(prefixLines(at('um\ndois', 0, 7), 'number').value).toBe('1. um\n2. dois');
  });

  it('takes the mark away when every line has it', () => {
    expect(prefixLines(at('> um\n> dois', 0, 11), 'quote').value).toBe('um\ndois');
  });

  it('swaps one kind of list for another', () => {
    expect(prefixLines(at('- um\n- dois', 0, 11), 'number').value).toBe('1. um\n2. dois');
  });
});

describe('fenceSelection', () => {
  it('puts the fence on lines of its own', () => {
    expect(fenceSelection(at('veja: npm i', 6, 11), 'código')).toEqual({ value: 'veja: \n```\nnpm i\n```', start: 11, end: 16 });
  });
});
