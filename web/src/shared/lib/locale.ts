import { useTranslation } from 'react-i18next';
import { i18n } from '@/shared/i18n';

export function currentLocale(): string {
  return i18n.resolvedLanguage ?? 'en';
}

export function useLocale(): string {
  const { i18n: translator } = useTranslation();
  return translator.resolvedLanguage ?? 'en';
}
