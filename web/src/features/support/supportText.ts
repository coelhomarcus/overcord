import { BugIcon, IdentificationCardIcon, QuestionIcon, ChatCircleIcon } from '@/shared/ui/icons';
import type { SupportCategory, SupportStatus } from './mySupport';

export const SUPPORT_CATEGORIES: readonly { value: SupportCategory; label: string; hint: string; icon: typeof QuestionIcon }[] = [
  { value: 'question', label: 'Dúvida', hint: 'Como algo funciona', icon: QuestionIcon },
  { value: 'problem', label: 'Problema', hint: 'Algo que não funciona', icon: BugIcon },
  { value: 'account', label: 'Conta', hint: 'Acesso, e-mail, Turbo', icon: IdentificationCardIcon },
  { value: 'other', label: 'Outro', hint: 'Qualquer outra coisa', icon: ChatCircleIcon },
];

export const supportCategoryLabel = (value: SupportCategory): string =>
  SUPPORT_CATEGORIES.find((c) => c.value === value)?.label ?? value;

/** What each state tells the person who opened the ticket. "Ticket" is masculine. */
export const SUPPORT_STATUS: Record<SupportStatus, { label: string; description: string; tone: string }> = {
  open: { label: 'Aberto', description: 'A equipe vai responder em breve.', tone: 'var(--color-yellow)' },
  in_progress: { label: 'Em andamento', description: 'A equipe está cuidando disso.', tone: 'var(--color-accent-text)' },
  waiting_user: { label: 'Aguardando você', description: 'A equipe respondeu e espera o seu retorno.', tone: 'var(--color-green)' },
  resolved: { label: 'Resolvido', description: 'Se ainda precisar de ajuda, responda para reabrir.', tone: 'var(--color-text-muted)' },
};

/** Who wrote a message, as its author reads the conversation. */
export const TEAM_NAME = 'Equipe Overcord';
