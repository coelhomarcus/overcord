import { CaretDownIcon, CheckIcon, CreditCardIcon, QrCodeIcon, XIcon } from '@/shared/ui/icons';
import { PageHeader } from '@/shared/PageHeader';
import { Button } from '@/shared/ui/primitives/button';
import { TurboBadge } from './TurboBadge';
import { TurboIcon } from './TurboIcon';
import { PERK_ICON, TURBO_UNTIL } from './turboPerks';
import { useTurbo } from './useTurbo';
import { TURBO_COMING_SOON, TURBO_NAME, TURBO_PAYMENT_SOON, TURBO_PRICE, TURBO_WHY, TURBO_WHY_TITLE, turboPerks, type TurboSizes } from './turboText';
import { useTurboSizes } from './useAttachmentLimit';

/** Grátis × Turbo, row by row: what each plan allows. */
const comparison = (sizes: TurboSizes): readonly { label: string; free: string; turbo: string }[] => [
  { label: 'Envio de arquivos', free: `Até ${sizes.free}`, turbo: `Até ${sizes.turbo}` },
  { label: 'Transmissão de tela', free: '720p e 1080p a 30 fps', turbo: 'Até 1440p a 60 fps' },
  { label: 'Emojis, figurinhas e sons', free: 'Só do servidor da conversa', turbo: 'De qualquer servidor seu, inclusive nas DMs' },
  { label: 'Imagens enviadas', free: 'Sempre compactadas', turbo: 'Com ou sem compactação' },
  { label: 'Insígnia no perfil', free: '', turbo: 'Insígnia Turbo' },
];

const PAYMENT_METHODS = [
  { id: 'card', label: 'Cartão de crédito', detail: 'Renova todo mês, cancele quando quiser.', icon: CreditCardIcon },
  { id: 'pix', label: 'Pix', detail: 'Pague um mês de cada vez.', icon: QrCodeIcon },
] as const;

const FAQ: readonly { question: string; answer: string }[] = [
  {
    question: 'O que acontece quando o Turbo acaba?',
    answer: 'Você volta aos limites do plano grátis. As mensagens que você já enviou continuam com os emojis e figurinhas de outros servidores; se editar uma delas, os que você não puder mais usar viram texto.',
  },
  {
    question: 'Posso cancelar quando quiser?',
    answer: 'Sim. Quando a assinatura abrir, você cancela a qualquer momento e o Turbo continua até o fim do período já pago.',
  },
  {
    question: 'Como consigo o Turbo agora?',
    answer: 'A assinatura ainda não está aberta. Por enquanto, a equipe do Overcord concede o Turbo a algumas contas.',
  },
];

/** What Turbo, the paid tier, gives and costs, and why it exists. Payment opens with Mercado Pago
 * (OVERCORD-187); until then every way to pay says "Em breve". */
export function TurboPage() {
  const turbo = useTurbo();
  const sizes = useTurboSizes();
  return (
    <main className="flex h-full min-h-0 flex-col">
      <PageHeader title={TURBO_NAME} />
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 py-6 md:px-8 md:py-8">
          <section aria-labelledby="turbo-hero" className="turbo-fill flex flex-col gap-5 rounded-2xl px-6 py-7 text-white md:px-8 md:py-9">
            <span className="flex size-14 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/25"><TurboIcon size={32} /></span>
            <div className="flex flex-col gap-2">
              <h2 id="turbo-hero" className="text-display leading-tight font-bold">
                {turbo.active ? `Seu ${TURBO_NAME} está ativo` : `Mais Overcord com o ${TURBO_NAME}`}
              </h2>
              <p className="max-w-prose text-body text-white/85">
                {turbo.active && turbo.until
                  ? `Até ${TURBO_UNTIL.format(turbo.until)}. Arquivos maiores, transmissões em HD e suas expressões em qualquer lugar.`
                  : 'Arquivos maiores, transmissões em HD e suas expressões em qualquer lugar, enquanto ajuda a manter o Overcord no ar.'}
              </p>
            </div>
            {!turbo.active && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <span className="text-title font-bold">{TURBO_PRICE}</span>
                <Button type="button" size="lg" disabled className="bg-white text-(--color-turbo-from) disabled:opacity-80">{TURBO_COMING_SOON}</Button>
                <span className="text-caption text-white/80">{TURBO_PAYMENT_SOON}</span>
              </div>
            )}
          </section>

          <section aria-labelledby="turbo-perks" className="flex flex-col gap-3">
            <h2 id="turbo-perks" className="text-title font-semibold text-text-strong">{`O que o ${TURBO_NAME} libera`}</h2>
            <ul className="grid gap-3 sm:grid-cols-2">
              {turboPerks(sizes).map((perk) => {
                const Icon = PERK_ICON[perk.feature];
                return (
                  <li key={perk.feature} className="flex items-start gap-3 rounded-xl border border-border-default bg-bg-card p-4">
                    <span aria-hidden className="flex size-9 flex-none items-center justify-center rounded-lg bg-fill-hover text-turbo-text"><Icon size={20} /></span>
                    <span className="flex min-w-0 flex-col">
                      <span className="text-label font-semibold text-text-strong">{perk.title}</span>
                      <span className="text-caption text-text-muted">{perk.detail}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>

          <section aria-labelledby="turbo-compare" className="flex flex-col gap-3">
            <h2 id="turbo-compare" className="text-title font-semibold text-text-strong">{`Grátis e ${TURBO_NAME}`}</h2>
            <div className="overflow-x-auto rounded-xl border border-border-default">
              <table className="w-full min-w-[30rem] border-collapse text-left text-label">
                <thead className="bg-fill-subtle text-caption text-text-muted">
                  <tr>
                    <th scope="col" className="px-4 py-2.5 font-medium"><span className="sr-only">Recurso</span></th>
                    <th scope="col" className="px-4 py-2.5 font-medium">Grátis</th>
                    <th scope="col" className="px-4 py-2.5 font-medium"><TurboBadge /></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-divider">
                  {comparison(sizes).map((row) => (
                    <tr key={row.label}>
                      <th scope="row" className="px-4 py-3 font-medium text-text-strong">{row.label}</th>
                      <td className="px-4 py-3 text-text-secondary">
                        {row.free || <><XIcon aria-hidden size={14} className="text-text-faint" /><span className="sr-only">Não incluído</span></>}
                      </td>
                      <td className="px-4 py-3 text-text-strong">
                        <span className="inline-flex items-center gap-1.5"><CheckIcon aria-hidden size={14} weight="fill" className="flex-none text-turbo-text" />{row.turbo}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section aria-labelledby="turbo-why" className="flex flex-col gap-2 rounded-xl bg-fill-subtle p-5">
            <h2 id="turbo-why" className="text-title font-semibold text-text-strong">{TURBO_WHY_TITLE}</h2>
            <p className="max-w-prose text-body text-text-secondary">{TURBO_WHY}</p>
          </section>

          {!turbo.active && (
            <section aria-labelledby="turbo-pay" className="flex flex-col gap-3">
              <h2 id="turbo-pay" className="text-title font-semibold text-text-strong">Formas de pagamento</h2>
              <ul className="grid gap-3 sm:grid-cols-2">
                {PAYMENT_METHODS.map(({ id, label, detail, icon: Icon }) => (
                  <li key={id} className="flex items-center gap-3 rounded-xl border border-border-default bg-bg-card p-4">
                    <Icon aria-hidden size={22} className="flex-none text-text-secondary" />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="text-label font-semibold text-text-strong">{label}</span>
                      <span className="text-caption text-text-muted">{detail}</span>
                    </span>
                    <Button type="button" size="sm" variant="secondary" disabled>{TURBO_COMING_SOON}</Button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section aria-labelledby="turbo-faq" className="flex flex-col gap-2">
            <h2 id="turbo-faq" className="text-title font-semibold text-text-strong">Perguntas frequentes</h2>
            <div className="flex flex-col divide-y divide-border-divider rounded-xl border border-border-default">
              {FAQ.map((item) => (
                <details key={item.question} className="group px-4 py-3">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-md text-label font-medium text-text-strong focus-ring [&::-webkit-details-marker]:hidden">
                    {item.question}
                    <CaretDownIcon aria-hidden size={16} className="flex-none text-text-muted transition-transform group-open:rotate-180 motion-reduce:transition-none" />
                  </summary>
                  <p className="mt-2 text-label text-text-secondary">{item.answer}</p>
                </details>
              ))}
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
