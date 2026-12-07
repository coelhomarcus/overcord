import { i18n as uiI18n } from '@/shared/i18n';
import { useTranslation } from 'react-i18next';
import type { ReactNode } from 'react';
import { cn } from '@/shared/lib/utils';
import { CheckIcon, XIcon } from '@/shared/ui/icons';
import { TurboIcon } from './TurboIcon';
import { TurboSection } from './TurboSection';
import { TURBO_NAME, type TurboSizes } from './turboText';

type Cell = string | boolean;
interface CompareGroup { title: string; rows: readonly { label: string; free: Cell; turbo: Cell }[] }

const compareGroups = (sizes: TurboSizes, translate = uiI18n.getFixedT(null, 'turbo')): readonly CompareGroup[] => [
  {
    title: translate('optionFilesAndImages'),
    rows: [
      { label: translate('optionUploadingFiles'), free: translate('optionUntilFree', { free: sizes.free }), turbo: translate('optionUntilTurbo', { turbo: sizes.turbo }) },
      { label: translate('optionImagesInOriginalQuality'), free: false, turbo: true },
    ],
  },
  {
    title: translate('optionCalls'),
    rows: [{ label: translate('optionScreenTransmission'), free: '720p e 1080p a 30 fps', turbo: translate('optionUpToPToFps') }],
  },
  {
    title: translate('optionExpressions'),
    rows: [
      { label: translate('optionEmojisFiguresAndSoundsOnTheServerItself'), free: true, turbo: true },
      { label: translate('optionEmojisFigurinesAndSoundsFromAnyOfYourServers'), free: false, turbo: true },
      { label: translate('optionExpressionsOfYourServersInDms'), free: false, turbo: true },
    ],
  },
  {
    title: translate('optionProfile'),
    rows: [
      { label: translate('optionTrackColor'), free: true, turbo: true },
      { label: translate('optionNameStyleFontsEffectsAndColors'), free: false, turbo: true },
      { label: translate('optionTwoColorProfileTheme'), free: false, turbo: true },
    ],
  },
];

function CellValue({ value }: { value: Cell }): ReactNode {
  const { t: translateUi } = useTranslation('turbo');
  if (value === true) return <><CheckIcon aria-hidden size={18} className="inline" /><span className="sr-only">{translateUi('included')}</span></>;
  if (value === false) return <><XIcon aria-hidden size={18} className="inline opacity-70" /><span className="sr-only">{translateUi('notIncluded')}</span></>;
  return value;
}

// the Turbo column is boxed in Turbo's violet, from the header to the last row
const TURBO_COL = 'border-x-2 border-(--turbo-col) bg-(--turbo-col-fill)';

/** Padrão × Turbo, row by row and grouped, with Turbo's column boxed. */
export function TurboCompare({ id, sizes }: { id: string; sizes: TurboSizes }) {
  const { t: translateUi } = useTranslation('turbo');
  const groups = compareGroups(sizes);
  return (
    <TurboSection id={id} title={translateUi('compareFeatures')}>
      <div className="overflow-x-auto pt-3 [--turbo-col-fill:color-mix(in_oklch,var(--color-turbo-from)_8%,transparent)] [--turbo-col:color-mix(in_oklch,var(--color-turbo-from),var(--color-turbo-to))]">
        <table className="w-full min-w-[34rem] border-separate border-spacing-0 text-left text-body">
          <thead>
            <tr>
              <th scope="col" className="border-b border-border-divider py-4 pr-4 align-bottom text-heading font-bold text-text-strong">{translateUi('features')}</th>
              <th scope="col" className="w-40 border-b border-border-divider px-3 py-4 text-center align-bottom font-semibold text-text-strong md:w-52">
                <span className="block">{translateUi('default')}</span>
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
