// Every word Turbo says, in one place: the badge, the locked options, the upsell and (later) its page.

/** What a locked spot asks Turbo for; the upsell opens on that perk. */
export type TurboFeature = 'uploads' | 'uncompressed' | 'streamQuality' | 'expressions' | 'general';

export const TURBO_NAME = 'Turbo';
export const TURBO_PRICE = 'R$ 14,90/mês';
export const TURBO_LOCKED_LABEL = 'Disponível com o Turbo';
export const TURBO_COMING_SOON = 'Em breve';
export const TURBO_PAYMENT_SOON = 'A assinatura por cartão e Pix chega em breve.';

export const TURBO_WHY_TITLE = 'Por que o Turbo existe';
export const TURBO_WHY = 'O Overcord não tem anúncios nem vende seus dados. Servidores, armazenamento e chamadas custam caro, e cada assinatura ajuda a manter tudo no ar para todo mundo.';

/** Each plan's largest file, as written (`8MB`): the server sets them, so they are read from it. */
export interface TurboSizes { free: string; turbo: string }

/** The upsell's headline when a spot opens it. */
export const turboHeadline = (feature: TurboFeature, sizes: TurboSizes): { title: string; body: string } => ({
  uploads: { title: `Envie arquivos de até ${sizes.turbo}`, body: `Sem Turbo, cada arquivo vai até ${sizes.free}.` },
  uncompressed: { title: 'Envie imagens na qualidade original', body: 'Sem Turbo, as imagens são sempre compactadas.' },
  streamQuality: { title: 'Transmita em 1440p a 60 fps', body: 'Sem Turbo, a transmissão vai até 1080p a 30 fps.' },
  expressions: { title: 'Use emojis, figurinhas e sons de qualquer servidor', body: 'Sem Turbo, você usa só os do servidor em que está.' },
  general: { title: 'Mais Overcord com o Turbo', body: 'Arquivos maiores, transmissões melhores e suas expressões em qualquer lugar.' },
})[feature];

export interface TurboPerk { feature: Exclude<TurboFeature, 'general'> | 'badge'; title: string; detail: string }

/** What Turbo gives, in the order the upsell and the page list it. */
export const turboPerks = (sizes: TurboSizes): readonly TurboPerk[] => [
  { feature: 'uploads', title: `Arquivos de até ${sizes.turbo}`, detail: `Em vez de ${sizes.free} por arquivo.` },
  { feature: 'streamQuality', title: 'Transmissão em HD', detail: '1080p a 60 fps e 1440p a 30 ou 60 fps.' },
  { feature: 'expressions', title: 'Expressões de qualquer servidor', detail: 'Emojis, figurinhas e sons dos seus servidores em qualquer conversa e nas DMs.' },
  { feature: 'uncompressed', title: 'Imagens sem compactar', detail: 'Escolha enviar a foto como ela é.' },
  { feature: 'badge', title: 'Insígnia Turbo', detail: 'No seu perfil, enquanto a assinatura durar.' },
];
