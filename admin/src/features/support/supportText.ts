import type { SupportStatus } from '@/features/admin/adminApi';

const CATEGORY_TEXT: Record<string, string> = {
  question: 'Dúvida',
  problem: 'Problema',
  account: 'Conta',
  other: 'Outro',
};

export const supportCategoryLabel = (value: string): string => CATEGORY_TEXT[value] ?? value;

/** "Ticket" is masculine. Named for the team: the person who opened it reads "Aguardando você" for `waiting_user`. */
export const SUPPORT_STATUS_TEXT: Record<SupportStatus, string> = {
  open: 'Aberto',
  in_progress: 'Em andamento',
  waiting_user: 'Aguardando usuário',
  resolved: 'Resolvido',
};

/** What each state means, so the admin knows what they are choosing. */
export const SUPPORT_STATUS_EFFECT: Record<SupportStatus, string> = {
  open: 'Espera uma resposta da equipe.',
  in_progress: 'Alguém da equipe está cuidando.',
  waiting_user: 'A equipe respondeu e espera a pessoa.',
  resolved: 'Concluído. Se a pessoa escrever de novo, ele reabre.',
};

export const SUPPORT_STATUSES: SupportStatus[] = ['open', 'in_progress', 'waiting_user', 'resolved'];
