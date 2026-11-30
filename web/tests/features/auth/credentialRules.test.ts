import { describe, expect, it } from 'vitest';
import { emailProblem, passwordProblem, usernameProblem } from '@/features/auth/credentialRules';

describe('usernameProblem', () => {
  it('accepts letters without accents, digits, _ . and -', () => {
    expect(usernameProblem('ana_Silva.99-x', true)).toBeNull();
  });

  it('names an accented letter at once, with the plain one to use', () => {
    expect(usernameProblem('joã', false)).toBe('Sem acentos: troque “ã” por “a”.');
    expect(usernameProblem('Ç', false)).toBe('Sem acentos: troque “Ç” por “C”.');
  });

  it('refuses spaces and other characters at once', () => {
    expect(usernameProblem('ana silva', false)).toBe('O nome de usuário não pode ter espaços.');
    expect(usernameProblem('ana@', false)).toBe('“@” não é permitido. Use letras sem acento, números, _ . ou -.');
    expect(usernameProblem('ana😀', false)).toBe('“😀” não é permitido. Use letras sem acento, números, _ . ou -.');
  });

  it('calls a name too short only once it is complete', () => {
    expect(usernameProblem('an', false)).toBeNull();
    expect(usernameProblem('an', true)).toBe('Use pelo menos 3 caracteres.');
    expect(usernameProblem('', true)).toBeNull();
  });
});

describe('emailProblem and passwordProblem', () => {
  it('judge only a complete, non-empty value', () => {
    expect(emailProblem('ana@', false)).toBeNull();
    expect(emailProblem('ana@', true)).toBe('Digite um e-mail válido, como nome@exemplo.com.');
    expect(emailProblem('ana@example.com', true)).toBeNull();
    expect(emailProblem('', true)).toBeNull();
    expect(passwordProblem('short', false)).toBeNull();
    expect(passwordProblem('short', true)).toBe('A senha precisa de pelo menos 8 caracteres.');
    expect(passwordProblem('long enough', true)).toBeNull();
  });
});
