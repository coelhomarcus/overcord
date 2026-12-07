import { currentLocale } from './locale';

/** The form of a counted phrase: `one` for 0 and 1 (as Portuguese counts), `other` for the rest, and
 * `zero` instead for exactly 0 when the phrase says it differently ("nenhum membro"). */
export function plural(count: number, one: string, other: string, zero?: string): string {
  if (count === 0 && zero !== undefined) return zero;
  return new Intl.PluralRules(currentLocale()).select(count) === 'one' ? one : other;
}
