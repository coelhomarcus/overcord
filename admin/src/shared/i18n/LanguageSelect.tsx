import { useTranslation } from 'react-i18next';
import { cn } from '@/shared/lib/utils';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/primitives/select';
import { changeLanguage, LANGUAGES, type Language } from './index';

export function LanguageSelect({ className, size = 'default' }: { className?: string; size?: 'sm' | 'default' }) {
  const { t, i18n } = useTranslation();

  return (
    <Select<Language> items={LANGUAGES} value={i18n.resolvedLanguage as Language} onValueChange={(language) => {
      if (language) void changeLanguage(language);
    }}>
      <SelectTrigger size={size} aria-label={t('language')} className={cn('min-w-36 max-w-full', className)}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {Object.entries(LANGUAGES).map(([locale, name]) => (
          <SelectItem key={locale} value={locale} lang={locale}>{name}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
