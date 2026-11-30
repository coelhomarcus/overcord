import type { FeedbackStatus } from '@/features/admin/adminApi';

const CATEGORY_TEXT: Record<string, string> = {
  idea: 'Ideia',
  problem: 'Problema',
  other: 'Outro',
};

export const feedbackCategoryLabel = (value: string): string => CATEGORY_TEXT[value] ?? value;

/** "Feedback" is masculine, so its states read differently from a report's. */
export const FEEDBACK_STATUS_TEXT: Record<FeedbackStatus, string> = {
  open: 'Novo',
  reviewing: 'Em análise',
  approved: 'Aprovado',
  declined: 'Recusado',
};

/** What each state tells the person who sent it, so the admin knows what they are choosing. */
export const FEEDBACK_STATUS_EFFECT: Record<FeedbackStatus, string> = {
  open: 'Ainda ninguém olhou.',
  reviewing: 'A equipe está avaliando.',
  approved: 'Vai entrar ou já entrou no Overcord.',
  declined: 'Não vai seguir adiante.',
};
