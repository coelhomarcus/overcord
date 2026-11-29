
const CATEGORIES_TEXT = {
  spam: 'Spam ou propaganda',
  harassment: 'Assédio ou ameaça',
  inappropriate: 'Conteúdo impróprio',
  impersonation: 'Falsa identidade',
  illegal: 'Atividade ilegal',
  other: 'Outro motivo',
} as const;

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
  return category ? CATEGORIES_TEXT[category] : value;
};
