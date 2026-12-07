import { i18n as uiI18n } from '@/shared/i18n';
import { BugIcon, IdentificationCardIcon, QuestionIcon, ChatCircleIcon } from '@/shared/ui/icons';
import type { SupportCategory, SupportStatus } from './mySupport';

export function getSupportCategories(translate = uiI18n.getFixedT(null, 'support')): readonly { value: SupportCategory; label: string; hint: string; icon: typeof QuestionIcon }[] {
  return [
    { value: 'question', label: translate('optionDoubt'), hint: uiI18n.t('support:howSomethingWorks'), icon: QuestionIcon },
    { value: 'problem', label: translate('optionProblem'), hint: translate('optionSomethingThatDoesnTWork'), icon: BugIcon },
    { value: 'account', label: translate('optionAccount'), hint: uiI18n.t('support:accessEmailOrTurbo'), icon: IdentificationCardIcon },
    { value: 'other', label: translate('optionOther'), hint: translate('optionAnythingElse'), icon: ChatCircleIcon },
  ];
}

export const supportCategoryLabel = (value: SupportCategory): string =>
  getSupportCategories().find((c) => c.value === value)?.label ?? value;

/** What each state tells the person who opened the ticket. "Ticket" is masculine. */
export function getSupportStatus(translate = uiI18n.getFixedT(null, 'support')): Record<SupportStatus, { label: string; description: string; tone: string }> {
  return {
    open: { label: translate('optionOpen'), description: translate('optionTheTeamWillRespondSoon'), tone: 'var(--color-yellow)' },
    in_progress: { label: translate('optionInProgress'), description: translate('optionTheTeamSOnIt'), tone: 'var(--color-accent-text)' },
    waiting_user: { label: translate('optionWaitingForYou'), description: translate('optionTheTeamHasRespondedAndAwaitsYourReturn'), tone: 'var(--color-green)' },
    resolved: { label: translate('optionSolved'), description: translate('optionIfYouStillNeedHelpAnswerToReopen'), tone: 'var(--color-text-muted)' },
  };
}

/** Who wrote a message, as its author reads the conversation. */
export function getTeamName(translate = uiI18n.getFixedT(null, 'support')) {
  return translate('optionTeamOvercord');
}
