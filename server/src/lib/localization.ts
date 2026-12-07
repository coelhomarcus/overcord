import { AsyncLocalStorage } from 'node:async_hooks';

export type Locale = 'en' | 'pt-BR';

const requestLocale = new AsyncLocalStorage<Locale>();

function supportedLocale(value: unknown): Locale | undefined {
  if (typeof value !== 'string') return undefined;
  const language = value.trim().toLowerCase();
  if (language === 'pt' || language.startsWith('pt-')) return 'pt-BR';
  if (language === 'en' || language.startsWith('en-')) return 'en';
}

export function preferredLocale(value: unknown): Locale {
  return supportedLocale(value) ?? 'en';
}

/** Clients without an Accept-Language header still receive the legacy API copy. */
export function negotiateLocale(header: string | undefined): Locale {
  if (!header) return 'pt-BR';
  let best = { locale: 'en' as Locale, quality: 0 };
  for (const entry of header.split(',')) {
    const [range, ...parameters] = entry.split(';');
    const locale = supportedLocale(range);
    const weight = parameters.find((parameter) => parameter.trimStart().startsWith('q='));
    const quality = weight === undefined ? 1 : Number(weight.trimStart().slice(2));
    if (locale && quality > best.quality && quality <= 1) best = { locale, quality };
  }
  return best.locale;
}

export function withRequestLocale<T>(locale: Locale, run: () => T): T {
  return requestLocale.run(locale, run);
}

export function currentRequestLocale(): Locale {
  return requestLocale.getStore() ?? 'en';
}
