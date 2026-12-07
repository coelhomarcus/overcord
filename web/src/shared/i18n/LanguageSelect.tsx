import { useTranslation } from 'react-i18next';
import { setPreference } from '@/shared/preferences/accountPreferences';
import { cn } from '@/shared/lib/utils';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/primitives/select';
import { changeLanguage, LANGUAGES, type Language } from './index';

export function LanguageSelect({ className, saveForNotifications = false }: { className?: string; saveForNotifications?: boolean }) {
  const { t, i18n } = useTranslation();

  function selectLanguage(language: Language | null) {
    if (!language) return;
    if (saveForNotifications) setPreference('notificationLanguage', language.toLowerCase());
    void changeLanguage(language);
  }

  return (
    <Select<Language> items={LANGUAGES} value={i18n.resolvedLanguage as Language} onValueChange={selectLanguage}>
      <SelectTrigger aria-label={t('language')} className={cn('min-w-44 max-w-full', className)}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent align="start">
        {Object.entries(LANGUAGES).map(([locale, name]) => (
          <SelectItem key={locale} value={locale} lang={locale}>{name}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
