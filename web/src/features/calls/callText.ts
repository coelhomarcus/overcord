import { i18n as uiI18n } from '@/shared/i18n';
/** The microphone processing profiles, as the device menus and the settings describe them. */
export function getInputProfileText(translate = uiI18n.getFixedT(null, 'calls')) {
  return {
    'voice-isolation': {
      label: translate('optionVoiceIsolation'),
      description: translate('optionReducesBackgroundAndEchoNoise'),
    },
    studio: {
      label: translate('optionStudio'),
      description: translate('optionPureAudioNoProcessingUseHeadphonesToAvoidEcho'),
    },
  } as const;
}

export function getShareQualityLabel(translate = uiI18n.getFixedT(null, 'calls')) {
  return {
    game1440: translate('optionGamePFps'),
    screen1440: translate('optionScreenPFps'),
    game1080: translate('optionGamePFps2'),
    screen1080: translate('optionScreenPFps2'),
    screen720: translate('optionScreenPFps3'),
  } as const;
}

/** Why the microphone is not on, as its button reads. */
export function getMicProblemLabel(translate = uiI18n.getFixedT(null, 'calls')) {
  return {
    'not-found': translate('optionNoMicrophoneFound'),
    denied: translate('optionMicrophoneBlockedByBrowser'),
    unavailable: translate('optionMicrophoneUnavailable'),
  } as const;
}
