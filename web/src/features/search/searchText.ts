import { i18n as uiI18n } from '@/shared/i18n';
export function getContentKindLabel(translate = uiI18n.getFixedT(null, 'search')) {
  return {
    image: translate('optionImage'),
    video: translate('optionVideo'),
    link: 'link',
    file: translate('optionFile'),
    audio: translate('optionAudio'),
    gif: 'GIF',
    sticker: translate('optionFigurine'),
    embed: translate('optionIncorporation'),
  } as const;
}
