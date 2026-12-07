import { i18n as uiI18n } from '@/shared/i18n';
import type { SupportStatus } from '@/features/admin/adminApi';

function getCategoryText(translate = uiI18n.getFixedT(null, 'support')): Record<string, string> {
  return {
    question: translate('optionDoubt'),
    problem: translate('optionProblem'),
    account: translate('optionAccount'),
    other: translate('optionOther'),
  };
}

export const supportCategoryLabel = (value: string): string => getCategoryText()[value] ?? value;

/** "Ticket" is masculine. Named for the team: the person who opened it reads "Aguardando você" for `waiting_user`. */
export function getSupportStatusText(translate = uiI18n.getFixedT(null, 'support')): Record<SupportStatus, string> {
  return {
    open: translate('optionOpen'),
    in_progress: translate('optionInProgress'),
    waiting_user: translate('optionWaitingUser'),
    resolved: translate('optionSolved'),
  };
}

/** What each state means, so the admin knows what they are choosing. */
export function getSupportStatusEffect(translate = uiI18n.getFixedT(null, 'support')): Record<SupportStatus, string> {
  return {
    open: translate('optionWaitForAnAnswerFromTheTeam'),
    in_progress: translate('optionSomeoneOnTheTeamIsTakingCareOfIt'),
    waiting_user: translate('optionTheTeamRespondedAndWaitsForThePerson'),
    resolved: translate('optionIfThePersonWritesAgainItReopens'),
  };
}

export const SUPPORT_STATUSES: SupportStatus[] = ['open', 'in_progress', 'waiting_user', 'resolved'];
