import { useTranslation } from 'react-i18next';
import { cn } from '@/shared/lib/utils';
import { changeLanguage, LANGUAGES, type Language } from './index';

export function LanguageSelect({ className, hideLabel }: { className?: string; hideLabel?: boolean }) {
  const { t, i18n } = useTranslation();

  return (
    <label className={cn('inline-flex flex-wrap items-center gap-2 text-label font-medium text-text-primary', className)}>
      <span className={hideLabel ? 'sr-only' : undefined}>{t('language')}</span>
      <select
        value={i18n.resolvedLanguage}
        onChange={(event) => void changeLanguage(event.target.value as Language)}
        className="min-h-9 rounded-md border border-border-default bg-bg-control px-2 text-label text-text-primary focus-ring"
      >
        {Object.entries(LANGUAGES).map(([locale, name]) => (
          <option key={locale} value={locale} lang={locale}>{name}</option>
        ))}
      </select>
    </label>
  );
}
