import type { ReactNode } from 'react';
import { cn } from '@/shared/lib/utils';
import { CheckIcon, XIcon } from '@/shared/ui/icons';
import { TurboIcon } from './TurboIcon';
import { TurboSection } from './TurboSection';
import { TURBO_NAME, type TurboSizes } from './turboText';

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

/** Padrão × Turbo, row by row and grouped, with Turbo's column boxed. */
export function TurboCompare({ id, sizes }: { id: string; sizes: TurboSizes }) {
  const groups = compareGroups(sizes);
  return (
    <TurboSection id={id} title="Compare os recursos">
      <div className="overflow-x-auto pt-3 [--turbo-col-fill:color-mix(in_oklch,var(--color-turbo-from)_8%,transparent)] [--turbo-col:color-mix(in_oklch,var(--color-turbo-from),var(--color-turbo-to))]">
        <table className="w-full min-w-[34rem] border-separate border-spacing-0 text-left text-body">
          <thead>
            <tr>
              <th scope="col" className="border-b border-border-divider py-4 pr-4 align-bottom text-heading font-bold text-text-strong">Recursos</th>
              <th scope="col" className="w-40 border-b border-border-divider px-3 py-4 text-center align-bottom font-semibold text-text-strong md:w-52">
                <span className="block">Padrão</span>
              </th>
              <th scope="col" className={cn(TURBO_COL, 'relative w-40 rounded-t-xl border-t-2 border-b border-b-border-divider bg-linear-to-b from-[color-mix(in_oklch,var(--color-turbo-from)_30%,transparent)] to-transparent px-3 py-4 text-center align-bottom font-semibold text-text-strong md:w-52')}>
                <span className="flex items-center justify-center gap-1.5"><TurboIcon size={16} trigger="none" />{TURBO_NAME}</span>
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
