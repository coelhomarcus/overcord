import { LOCALE } from '@/shared/lib/locale';

// Every word Turbo says, in one place: the badge, the locked options, the upsell, its page and checkout.

/** What a locked spot asks Turbo for; the upsell opens on that perk. */
export type TurboFeature = 'nameStyle' | 'profileTheme' | 'uploads' | 'uncompressed' | 'streamQuality' | 'expressions' | 'general';

export const TURBO_NAME = 'Turbo';
export const TURBO_LOCKED_LABEL = 'Disponível com o Turbo';
export const TURBO_SUBSCRIBE = 'Assinar';
export const TURBO_COMING_SOON = 'Em breve';
export const TURBO_PAYMENT_SOON = 'O pagamento por Pix e cartão chega em breve.';

const BRL = new Intl.NumberFormat(LOCALE, { style: 'currency', currency: 'BRL' });
/** "R$ 14,90" from 1490 */
export const formatBrl = (cents: number): string => BRL.format(cents / 100);

/** How Turbo is paid: one month at a time, renewed by hand, or a subscription that renews itself. */
export type TurboPlan = 'once' | 'monthly';

export interface TurboPlanInfo {
  label: string;
  /** what one payment costs, in centavos */
  cents: number;
  /** after the price in the total: "R$ 14,90 / mês" */
  per: string;
  /** under the price on an option */
  detail: string;
  /** how it is paid, beside the name */
  methods: string;
  /** what choosing it means, under the total */
  terms: string;
}

export const TURBO_PLANS: Record<TurboPlan, TurboPlanInfo> = {
  once: {
    label: 'Pagamento único',
    cents: 1490,
    per: '1 mês',
    detail: '1 mês de Turbo, sem renovação',
    methods: 'Pix ou cartão',
    terms: 'O pagamento único libera 1 mês de Turbo e não renova sozinho. Quando acabar, é só pagar de novo.',
  },
  monthly: {
    label: 'Mensal',
    cents: 1490,
    per: 'mês',
    detail: 'Cobrado todo mês',
    methods: 'Cartão de crédito',
    terms: 'O Turbo mensal é uma assinatura automática. Cancele quando quiser: ele continua até o fim do mês já pago.',
  },
};

/** The order the options are offered in, and the one chosen until the user picks. */
export const TURBO_PLAN_ORDER: readonly TurboPlan[] = ['once', 'monthly'];
export const TURBO_DEFAULT_PLAN: TurboPlan = 'monthly';

/** "R$ 14,90/mês": the price a short spot quotes. */
export const TURBO_PRICE = `${formatBrl(TURBO_PLANS.monthly.cents)}/mês`;

export const TURBO_WHY_TITLE = 'Por que o Turbo existe';
export const TURBO_WHY = 'Servidores, armazenamento e chamadas custam caro. Cada assinatura ajuda a pagar essas contas e a manter o Overcord no ar para todo mundo.';

/** Each plan's largest file, as written (`8MB`): the server sets them, so they are read from it. */
export interface TurboSizes { free: string; turbo: string }

/** The upsell's headline when a spot opens it. */
export const turboHeadline = (feature: TurboFeature, sizes: TurboSizes): { title: string; body: string } => ({
  nameStyle: { title: 'Dê estilo ao seu nome', body: 'Sem Turbo, seu nome aparece na fonte e na cor de todo mundo.' },
  profileTheme: { title: 'Pinte o seu perfil inteiro', body: 'Sem Turbo, o perfil fica nas cores do Overcord.' },
  uploads: { title: `Envie arquivos de até ${sizes.turbo}`, body: `Sem Turbo, cada arquivo vai até ${sizes.free}.` },
  uncompressed: { title: 'Envie imagens na qualidade original', body: 'Sem Turbo, as imagens são sempre compactadas.' },
  streamQuality: { title: 'Transmita em 1440p a 60 fps', body: 'Sem Turbo, a transmissão vai até 1080p a 30 fps.' },
  expressions: { title: 'Use emojis, figurinhas e sons de qualquer servidor', body: 'Sem Turbo, você usa só os do servidor em que está.' },
  general: { title: 'Mais Overcord com o Turbo', body: 'Um perfil com a sua cara, arquivos maiores, transmissões melhores e suas expressões em qualquer lugar.' },
})[feature];

export interface TurboPerk { feature: Exclude<TurboFeature, 'general'> | 'badge'; title: string; detail: string }

/** What Turbo gives, in the order the upsell and the page list it. */
export const turboPerks = (sizes: TurboSizes): readonly TurboPerk[] => [
  { feature: 'nameStyle', title: 'Estilo do nome', detail: '12 fontes e efeitos como Neon, Pop, Gummy e Prism, nas cores que você quiser.' },
  { feature: 'profileTheme', title: 'Tema do perfil', detail: 'Duas cores, de cima para baixo, em todo o seu perfil: no perfil completo, no card dos membros e ao lado das DMs.' },
  { feature: 'uploads', title: `Arquivos de até ${sizes.turbo}`, detail: `Em vez de ${sizes.free} por arquivo.` },
  { feature: 'streamQuality', title: 'Transmissão em HD', detail: '1080p a 60 fps e 1440p a 30 ou 60 fps.' },
  { feature: 'expressions', title: 'Expressões de qualquer servidor', detail: 'Emojis, figurinhas e sons dos seus servidores em qualquer conversa e nas DMs.' },
  { feature: 'uncompressed', title: 'Imagens sem compactar', detail: 'Escolha enviar a foto como ela é.' },
  { feature: 'badge', title: 'Insígnia Turbo', detail: 'No seu perfil, enquanto a assinatura durar.' },
];
