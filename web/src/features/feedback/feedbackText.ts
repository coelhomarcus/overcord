import { BugIcon, ChatCircleIcon, LightbulbIcon } from '@/shared/ui/icons';
import type { FeedbackCategory, FeedbackStatus } from './myFeedback';

export const FEEDBACK_CATEGORIES: readonly { value: FeedbackCategory; label: string; hint: string; icon: typeof LightbulbIcon }[] = [
  { value: 'idea', label: 'Ideia', hint: 'Algo novo ou melhor', icon: LightbulbIcon },
  { value: 'problem', label: 'Problema', hint: 'Algo que não funciona', icon: BugIcon },
  { value: 'other', label: 'Outro', hint: 'Qualquer outra coisa', icon: ChatCircleIcon },
];

export const feedbackCategoryLabel = (value: FeedbackCategory): string =>
  FEEDBACK_CATEGORIES.find((c) => c.value === value)?.label ?? value;

/** What each state tells the person who sent it. "Feedback" is masculine. */
export const FEEDBACK_STATUS: Record<FeedbackStatus, { label: string; description: string; tone: string }> = {
  open: { label: 'Enviado', description: 'A equipe ainda vai olhar.', tone: 'var(--color-text-muted)' },
  reviewing: { label: 'Em análise', description: 'A equipe está avaliando.', tone: 'var(--color-accent-text)' },
  approved: { label: 'Aprovado', description: 'Vai entrar ou já entrou no Overcord.', tone: 'var(--color-green)' },
  declined: { label: 'Recusado', description: 'Não vai seguir adiante por agora.', tone: 'var(--color-red)' },
};
