import { i18n as uiI18n } from '@/shared/i18n';
/** What a locked spot asks Turbo for; the upsell opens on that perk. */
export type TurboFeature = 'nameStyle' | 'profileTheme' | 'uploads' | 'uncompressed' | 'streamQuality' | 'expressions' | 'general';

export const TURBO_NAME = 'Turbo';
export function getTurboLockedLabel(translate = uiI18n.getFixedT(null, 'turbo')) {
  return translate('optionAvailableWithTurbo');
}
export function getTurboRequest(translate = uiI18n.getFixedT(null, 'turbo')) {
  return translate('optionAskForAdmin');
}
export function getTurboWhyTitle(translate = uiI18n.getFixedT(null, 'turbo')) {
  return translate('optionHowToGetTurbo');
}
export function getTurboWhy(translate = uiI18n.getFixedT(null, 'turbo')) {
  return translate('optionTheInstanceAdministratorDecidesWhoGetsTurboAndHowLong');
}

/** Each account type's largest file, as written (`8MB`): the server sets them, so they are read from it. */
export interface TurboSizes { free: string; turbo: string }

/** The upsell's headline when a spot opens it. */
export const turboHeadline = (feature: TurboFeature, sizes: TurboSizes, translate = uiI18n.getFixedT(null, 'turbo')): { title: string; body: string } => ({
  nameStyle: { title: translate('optionGiveStyleToYourName'), body: translate('optionWithoutTurboHisNameAppearsInTheSourceAndColorOf') },
  profileTheme: { title: translate('optionPaintYourEntireProfile'), body: translate('optionWithoutTurboTheProfileIsInTheColorsOfOvercord') },
  uploads: { title: translate('optionSendFilesUpToTurbo', { turbo: sizes.turbo }), body: translate('optionWithoutTurboEachFileGoesUpToFree', { free: sizes.free }) },
  uncompressed: { title: translate('optionSendImagesInOriginalQuality'), body: translate('optionWithoutTurboTheImagesAreAlwaysCompressed') },
  streamQuality: { title: translate('streamHighQuality'), body: translate('optionWithoutTurboTheTransmissionGoesUpToPAtFps') },
  expressions: { title: translate('optionUseEmojisCardsAndSoundsFromAnyServer'), body: translate('optionWithoutTurboYouOnlyUseThoseOnTheServerYouRe') },
  general: { title: translate('optionMoreOvercordWithTurbo'), body: translate('optionAProfileWithYourFaceBiggerFilesBetterTransmissionsAndYour') },
})[feature];

export interface TurboPerk { feature: Exclude<TurboFeature, 'general'>; title: string; detail: string }

/** What Turbo gives, in the order the upsell and the page list it. */
export const turboPerks = (sizes: TurboSizes, translate = uiI18n.getFixedT(null, 'turbo')): readonly TurboPerk[] => [
  { feature: 'nameStyle', title: translate('optionNameStyle'), detail: translate('optionFontsAndEffectsLikeNeonPopGummyAndPrismInAny') },
  { feature: 'profileTheme', title: translate('optionProfileTheme'), detail: translate('optionTwoColorsFromTopToBottomThroughoutItsProfileFullProfile') },
  { feature: 'uploads', title: translate('optionFilesUpToTurbo', { turbo: sizes.turbo }), detail: translate('optionInsteadOfFreePerFile', { free: sizes.free }) },
  { feature: 'streamQuality', title: translate('optionHdTransmission'), detail: '1080p a 60 fps e 1440p a 30 ou 60 fps.' },
  { feature: 'expressions', title: translate('optionExpressionsFromAnyServer'), detail: translate('optionEmojisFigurinesAndSoundsFromYourServersInAnyConversationAnd') },
  { feature: 'uncompressed', title: translate('optionImagesWithoutCompacting'), detail: translate('optionChooseToSendThePhotoAsItIs') },
];
