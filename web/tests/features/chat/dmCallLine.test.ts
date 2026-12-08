import { describe, expect, it } from 'vitest';
import { dmCallLine, formatCallLength } from '@/features/chat/dmCallLine';

describe('formatCallLength', () => {
  it('keeps seconds under a minute and floors the rest', () => {
    expect(formatCallLength(1)).toBe('1 segundo');
    expect(formatCallLength(59)).toBe('59 segundos');
    expect(formatCallLength(90)).toBe('1 minuto');
    expect(formatCallLength(120)).toBe('2 minutos');
    expect(formatCallLength(3600)).toBe('1 hora');
    expect(formatCallLength(3720)).toBe('1 hora e 2 minutos');
  });
});

describe('dmCallLine', () => {
  it('names the caller for the other person and says "You" for the caller', () => {
    expect(dmCallLine({ viewerId: 'a', callerId: 'a', callerName: 'Marcus', durationSeconds: null })).toBe('Você iniciou uma chamada.');
    expect(dmCallLine({ viewerId: 'b', callerId: 'a', callerName: 'Marcus', durationSeconds: 90 })).toBe('Marcus iniciou uma chamada que durou 1 minuto.');
    expect(dmCallLine({ viewerId: 'b', callerId: null, callerName: '', durationSeconds: null })).toBe('Alguém iniciou uma chamada.');
  });
});
