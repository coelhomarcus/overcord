import type { ReactNode } from 'react';
import Gem from 'kubai-icons-react/icons/gem';
import { cn } from '@/shared/lib/utils';
import { CheckIcon, ImageIcon, MonitorIcon, SmileyIcon, UploadSimpleIcon, XIcon, type IconComponent } from '@/shared/ui/icons';
import { Button } from '@/shared/ui/primitives/button';
import { TurboIcon } from './TurboIcon';
import { TurboPlanOptions } from './TurboPlanOptions';
import { TurboSection } from './TurboSection';
import { TurboWordmark } from './TurboWordmark';
import { TURBO_CTA, TURBO_PLAN_TITLE } from './turboStyles';
import { chooseTurboPlan, openTurboCheckout, useTurboCheckout } from './turboCheckout';
import { PERK_ICON, TURBO_UNTIL } from './turboPerks';
import { TURBO_NAME, TURBO_PRICE, TURBO_SUBSCRIBE, formatBrl, turboPerks, type TurboSizes } from './turboText';
import type { TurboState } from './useTurbo';

const freeLimits = (sizes: TurboSizes): readonly { icon: IconComponent; label: string }[] => [
  { icon: UploadSimpleIcon, label: `Arquivos de até ${sizes.free}` },
  { icon: MonitorIcon, label: 'Transmissão em 720p e 1080p a 30 fps' },
  { icon: SmileyIcon, label: 'Emojis, figurinhas e sons do servidor da conversa' },
  { icon: ImageIcon, label: 'Imagens compactadas ao enviar' },
];

function PlanList({ items, className }: { items: readonly { icon: IconComponent; label: string }[]; className?: string }) {
  return (
    <ul className={cn('flex flex-col gap-3', className)}>
      {items.map(({ icon: Icon, label }) => (
        <li key={label} className="flex items-start gap-3 text-body font-medium">
          <Icon aria-hidden size={20} className="mt-px flex-none opacity-90" />
          {label}
        </li>
      ))}
    </ul>
  );
}

/** Grátis beside Turbo, each with what it gives; Turbo's card is where a way to pay is chosen. */
export function TurboPlanCards({ id, sizes, turbo }: { id: string; sizes: TurboSizes; turbo: TurboState }) {
  const { plan } = useTurboCheckout();
  const perks = turboPerks(sizes).map((perk) => ({ icon: PERK_ICON[perk.feature], label: perk.title }));
  return (
    <TurboSection id={id} title="Escolha seu plano">
      {/* side by side only where the page itself, not the window, is wide enough for both */}
      <div className="@container">
        <div className="mx-auto grid w-full max-w-4xl items-stretch gap-6 @3xl:grid-cols-2">
          <article aria-labelledby={`${id}-free`} className="flex flex-col rounded-2xl border border-border-default bg-bg-card text-text-strong">
            <div className="flex flex-col gap-5 p-6">
              <h3 id={`${id}-free`} className={TURBO_PLAN_TITLE}>Grátis</h3>
              <PlanList items={freeLimits(sizes)} className="text-text-secondary" />
            </div>
            <div className="mt-auto flex flex-col gap-3 border-t border-border-divider p-6">
              <p className="flex items-baseline justify-between gap-3">
                <span className="text-body text-text-secondary">Para todo mundo, sempre</span>
                <span className="text-heading font-bold">{formatBrl(0)}</span>
              </p>
              {!turbo.active && <Button type="button" size="lg" variant="secondary" disabled className="w-full">Seu plano atual</Button>}
            </div>
          </article>

          <article aria-labelledby={`${id}-turbo`} data-kubai-trigger className="turbo-card relative flex flex-col rounded-2xl text-white ring-1 ring-white/15">
            <Gem size={84} color="#FF7AD9" trigger="parent" className="pointer-events-none absolute -top-8 right-4 drop-shadow-[0_12px_24px_rgb(0_0_0/0.4)]" />
            <div className="flex flex-col gap-5 p-6">
              <h3 id={`${id}-turbo`} className="flex items-center gap-2"><TurboIcon size={26} onColor trigger="none" /><TurboWordmark /></h3>
              <div className="flex flex-col gap-3">
                <p className="text-label font-semibold text-white/80">Tudo do Grátis, além de:</p>
                <PlanList items={perks} />
              </div>
            </div>
            <div className="mt-auto flex flex-col gap-3 border-t border-white/15 p-6">
              {turbo.active && turbo.until ? (
                <p className="flex flex-col gap-1 rounded-xl bg-white/10 px-4 py-3 ring-1 ring-white/15">
                  <span className="text-body font-semibold">{`Ativo até ${TURBO_UNTIL.format(turbo.until)}`}</span>
                  <span className="text-caption text-white/75">Obrigado por manter o Overcord no ar.</span>
                </p>
              ) : (
                <>
                  <TurboPlanOptions value={plan} onChange={chooseTurboPlan} tone="onColor" />
                  <Button type="button" size="lg" className={cn(TURBO_CTA, 'mt-1 w-full')} onClick={() => openTurboCheckout(plan)}>
                    <TurboIcon size={18} />
                    {TURBO_SUBSCRIBE}
                  </Button>
                </>
              )}
            </div>
          </article>
        </div>
      </div>
    </TurboSection>
  );
}

type Cell = string | boolean;
interface CompareGroup { title: string; rows: readonly { label: string; free: Cell; turbo: Cell }[] }

const compareGroups = (sizes: TurboSizes): readonly CompareGroup[] => [
  {
    title: 'Arquivos e imagens',
    rows: [
      { label: 'Envio de arquivos', free: `Até ${sizes.free}`, turbo: `Até ${sizes.turbo}` },
      { label: 'Imagens na qualidade original', free: false, turbo: true },
    ],
  },
  {
    title: 'Chamadas',
    rows: [{ label: 'Transmissão de tela', free: '720p e 1080p a 30 fps', turbo: 'Até 1440p a 60 fps' }],
  },
  {
    title: 'Expressões',
    rows: [
      { label: 'Emojis, figurinhas e sons no próprio servidor', free: true, turbo: true },
      { label: 'Emojis, figurinhas e sons de qualquer servidor seu', free: false, turbo: true },
      { label: 'Expressões dos seus servidores nas DMs', free: false, turbo: true },
    ],
  },
  {
    title: 'Perfil',
    rows: [
      { label: 'Cor da faixa', free: true, turbo: true },
      { label: 'Estilo do nome: fontes, efeitos e cores', free: false, turbo: true },
      { label: 'Tema do perfil em duas cores', free: false, turbo: true },
      { label: 'Insígnia Turbo', free: false, turbo: true },
    ],
  },
];

function CellValue({ value }: { value: Cell }): ReactNode {
  if (value === true) return <><CheckIcon aria-hidden size={18} className="inline" /><span className="sr-only">Incluído</span></>;
  if (value === false) return <><XIcon aria-hidden size={18} className="inline opacity-70" /><span className="sr-only">Não incluído</span></>;
  return value;
}

// the Turbo column is boxed in Turbo's violet, from the header to the last row
const TURBO_COL = 'border-x-2 border-(--turbo-col) bg-(--turbo-col-fill)';

/** Grátis × Turbo, row by row and grouped, with Turbo's column boxed. */
export function TurboCompare({ id, sizes }: { id: string; sizes: TurboSizes }) {
  const groups = compareGroups(sizes);
  return (
    <TurboSection id={id} title="Compare os planos">
      <div className="overflow-x-auto pt-3 [--turbo-col-fill:color-mix(in_oklch,var(--color-turbo-from)_8%,transparent)] [--turbo-col:color-mix(in_oklch,var(--color-turbo-from),var(--color-turbo-to))]">
        <table className="w-full min-w-[34rem] border-separate border-spacing-0 text-left text-body">
          <thead>
            <tr>
              <th scope="col" className="border-b border-border-divider py-4 pr-4 align-bottom text-heading font-bold text-text-strong">Preços e recursos</th>
              <th scope="col" className="w-40 border-b border-border-divider px-3 py-4 text-center align-bottom font-semibold text-text-strong md:w-52">
                <span className="block">Grátis</span>
                <span className="block text-label font-medium text-text-muted">{formatBrl(0)}</span>
              </th>
              <th scope="col" className={cn(TURBO_COL, 'relative w-40 rounded-t-xl border-t-2 border-b border-b-border-divider bg-linear-to-b from-[color-mix(in_oklch,var(--color-turbo-from)_30%,transparent)] to-transparent px-3 py-4 text-center align-bottom font-semibold text-text-strong md:w-52')}>
                <span className="turbo-fill absolute -top-3 left-1/2 -translate-x-1/2 rounded-full px-2.5 py-0.5 text-micro leading-4 font-bold tracking-wide whitespace-nowrap text-white uppercase">Apoia o Overcord</span>
                <span className="flex items-center justify-center gap-1.5"><TurboIcon size={16} trigger="none" />{TURBO_NAME}</span>
                <span className="block text-label font-medium text-text-muted">{TURBO_PRICE}</span>
              </th>
            </tr>
          </thead>
          {groups.map((group, groupIndex) => (
            <tbody key={group.title}>
              <tr>
                <th scope="rowgroup" colSpan={2} className="pt-8 pb-3 text-title font-bold text-text-strong">{group.title}</th>
                <td aria-hidden className={TURBO_COL} />
              </tr>
              {group.rows.map((row, rowIndex) => {
                const last = groupIndex === groups.length - 1 && rowIndex === group.rows.length - 1;
                return (
                  <tr key={row.label}>
                    <th scope="row" className="border-b border-border-divider py-4 pr-4 font-medium text-text-strong">{row.label}</th>
                    <td className="border-b border-border-divider px-3 py-4 text-center text-text-secondary"><CellValue value={row.free} /></td>
                    <td className={cn(TURBO_COL, 'border-b border-b-border-divider px-3 py-4 text-center font-medium text-text-strong', last && 'rounded-b-xl border-b-2 border-b-(--turbo-col)')}>
                      <CellValue value={row.turbo} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          ))}
        </table>
      </div>
    </TurboSection>
  );
}
