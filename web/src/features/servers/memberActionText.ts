import { i18n as uiI18n } from '@/shared/i18n';
/** What the confirmation for removing or promoting a member says, wherever it is asked. */
export function getMemberActionText(translate = uiI18n.getFixedT(null, 'servers')) {
  return {
    kick: {
      label: uiI18n.t('servers:kick'),
      title: (name: string) => `Expulsar ${name}`,
      description: translate('optionThePersonExitsTheServerAndOnlyComesBackWithA'),
    },
    ban: {
      label: uiI18n.t('servers:ban'),
      title: (name: string) => `Banir ${name}`,
      description: translate('optionThePersonLeavesTheServerAndCannotReturnEitherByLink'),
    },
    transfer: {
      label: uiI18n.t('servers:transferOwnership'),
      title: (name: string) => `Transferir ${name}`,
      description: translate('optionThisPersonBecomesTheOwnerOfTheServerAndYouStop'),
    },
  } as const;
}
