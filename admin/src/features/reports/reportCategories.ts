import { i18n as uiI18n } from '@/shared/i18n';

function getCategoriesText(translate = uiI18n.getFixedT(null, 'reports')) {
  return {
    spam: 'Spam ou propaganda',
    harassment: translate('optionHarassmentOrThreat'),
    inappropriate: translate('optionImproperContent'),
    impersonation: 'Falsa identidade',
    illegal: 'Atividade ilegal',
    other: translate('optionAnotherReason'),
  } as const;
}

const REPORT_CATEGORIES = [
  { value: 'spam' },
  { value: 'harassment' },
  { value: 'inappropriate' },
  { value: 'impersonation' },
  { value: 'illegal' },
  { value: 'other' },
] as const;

export const categoryLabel = (value: string): string => {
  const category = REPORT_CATEGORIES.find((c) => c.value === value)?.value;
  return category ? getCategoriesText()[category] : value;
};
