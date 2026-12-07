import { i18n as uiI18n } from '@/shared/i18n';
import type { InviteOutcome } from '@/shared/api/api';

function getOutcome(translate = uiI18n.getFixedT(null, 'conversations')) {
  return {
    sent: translate('optionInvitationSent'),
    already_pending: translate('optionYouAlreadyHaveAPendingInvitation'),
    already_member: translate('optionIsAlreadyOnTheServer'),
    not_friends: translate('optionHeSNotYourFriendAnymore'),
    unavailable: translate('optionUnavailable'),
    server_full: translate('optionServerIsFull'),
    banned: translate('optionThisPersonIsBannedFromTheServer'),
  } as const;
}

export function describeInviteOutcome(outcome: InviteOutcome): string {
  return getOutcome()[outcome];
}
