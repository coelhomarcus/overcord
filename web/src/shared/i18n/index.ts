import { createInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';
import { en } from './locales/en';
import { ptBR } from './locales/pt-BR';

declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'common';
    resources: typeof en;
  }
}

export const LANGUAGES = { en: 'English', 'pt-BR': 'Português (Brasil)' } as const;
export type Language = keyof typeof LANGUAGES;

const DEFAULT_LANGUAGE: Language = 'en';
const STORAGE_KEY = 'overcord.language';

function parseLanguage(value: string | null): Language {
  return value && Object.hasOwn(LANGUAGES, value) ? value as Language : DEFAULT_LANGUAGE;
}

export function savedLanguage(): string | null {
  try { return localStorage.getItem(STORAGE_KEY); } catch { return null; }
}

export const i18n = createInstance();

void i18n.use(initReactI18next).init({
  resources: { en, 'pt-BR': ptBR },
  lng: parseLanguage(savedLanguage()),
  fallbackLng: DEFAULT_LANGUAGE,
  supportedLngs: Object.keys(LANGUAGES),
  load: 'currentOnly',
  ns: Object.keys(en),
  defaultNS: 'common',
  initAsync: false,
  interpolation: { escapeValue: false },
});

export function followLanguage() {
  const updateDocument = (language: string) => { document.documentElement.lang = language; };
  updateDocument(i18n.language);
  i18n.on('languageChanged', updateDocument);
  window.addEventListener('storage', (event) => {
    if (event.key === STORAGE_KEY) void i18n.changeLanguage(parseLanguage(event.newValue));
  });
}

export function changeLanguage(language: Language) {
  try { localStorage.setItem(STORAGE_KEY, language); } catch { /* the choice still applies to this tab */ }
  return i18n.changeLanguage(language);
}
