/** The microphone processing profiles, as the device menus and the settings describe them. */
export const INPUT_PROFILE_TEXT = {
  'voice-isolation': {
    label: 'Isolamento de voz',
    description: 'Reduz ruído de fundo e eco',
  },
  studio: {
    label: 'Estúdio',
    description: 'Áudio puro, sem processamento. Use fones para evitar eco',
  },
} as const;

export const SHARE_QUALITY_LABEL = {
  game1440: 'Jogo (1440p, 60 fps)',
  screen1440: 'Tela (1440p, 30 fps)',
  game1080: 'Jogo (1080p, 60 fps)',
  screen1080: 'Tela (1080p, 30 fps)',
  screen720: 'Tela (720p, 30 fps)',
} as const;

/** Why the microphone is not on, as its button reads. */
export const MIC_PROBLEM_LABEL = {
  'not-found': 'Nenhum microfone encontrado',
  denied: 'Microfone bloqueado pelo navegador',
  unavailable: 'Microfone indisponível',
} as const;
