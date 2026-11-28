import type { InviteOutcome } from '@/shared/api/api';

const OUTCOME = {
  sent: 'convite enviado',
  already_pending: 'já tem um convite pendente',
  already_member: 'já está no servidor',
  not_friends: 'não é mais seu amigo',
  unavailable: 'indisponível',
  server_full: 'o servidor está cheio',
  banned: 'essa pessoa está banida do servidor',
} as const;

export function describeInviteOutcome(outcome: InviteOutcome): string {
  return OUTCOME[outcome];
}
