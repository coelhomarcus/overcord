import { i18n as uiI18n } from '@/shared/i18n';
export function getStatusLabel(translate = uiI18n.getFixedT(null, 'status')) {
  return {
    online: translate('optionAvailable'),
    idle: translate('optionAbsent'),
    dnd: translate('optionDonTDisturb'),
    invisible: translate('optionInvisible'),
    offline: 'Offline',
  } as const;
}
