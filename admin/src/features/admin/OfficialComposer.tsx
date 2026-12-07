import { i18n as uiI18n } from '@/shared/i18n';
import { useTranslation } from 'react-i18next';
import { useLayoutEffect, useRef } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import {
  CodeBlockIcon, CodeIcon, EyeSlashIcon, ListBulletsIcon, ListNumbersIcon, QuestionIcon, QuotesIcon,
  TextBolderIcon, TextItalicIcon, TextStrikethroughIcon, type IconComponent,
} from '@/shared/ui/icons';
import { Popover, PopoverContent, PopoverTrigger } from '@/shared/ui/primitives/popover';
import { Button } from '@/shared/ui/primitives/button';
import { MessageText } from '@/features/messages/MessageText';
import { fenceSelection, prefixLines, wrapSelection, type TextEdit } from '@/features/messages/formatText';

type Action = { label: string; icon: IconComponent; keys?: string; apply: (edit: TextEdit) => TextEdit };

function getActions(translate = uiI18n.getFixedT(null, 'official')): Action[][] {
  return [
    [
      { label: uiI18n.t('official:bold'), icon: TextBolderIcon, keys: 'B', apply: (edit) => wrapSelection(edit, '**', 'negrito') },
      { label: translate('optionItalics'), icon: TextItalicIcon, keys: 'I', apply: (edit) => wrapSelection(edit, '*', translate('optionItalic')) },
      { label: uiI18n.t('official:strikethrough'), icon: TextStrikethroughIcon, apply: (edit) => wrapSelection(edit, '~~', 'riscado') },
      { label: 'Spoiler', icon: EyeSlashIcon, apply: (edit) => wrapSelection(edit, '||', 'spoiler') },
    ],
    [
      { label: translate('optionList'), icon: ListBulletsIcon, apply: (edit) => prefixLines(edit, 'bullet') },
      { label: translate('optionNumberedList'), icon: ListNumbersIcon, apply: (edit) => prefixLines(edit, 'number') },
      { label: translate('optionQuotation'), icon: QuotesIcon, apply: (edit) => prefixLines(edit, 'quote') },
    ],
    [
      { label: translate('optionCode'), icon: CodeIcon, apply: (edit) => wrapSelection(edit, '`', translate('optionCode2')) },
      { label: translate('optionCodeBlock'), icon: CodeBlockIcon, apply: (edit) => fenceSelection(edit, translate('optionCode2')) },
    ],
  ];
}
const MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

/** What each mark does, written out and drawn as the app draws it. */
function getGuide(translate = uiI18n.getFixedT(null, 'official')): { source: string; note?: string }[] {
  return [
    { source: translate('boldGuide') },
    { source: translate('optionItalics2') },
    { source: translate('strikethroughGuide') },
    { source: '||spoiler||', note: translate('optionHiddenUntilThePersonTouches') },
    { source: translate('optionCode3') },
    { source: translate('optionQuote') },
    { source: translate('optionListItem') },
    { source: translate('numberedGuide') },
    { source: 'https://chat.example.com', note: translate('linkGuide') },
    { source: '<https://chat.example.com>', note: translate('optionLinkWithoutPriorCard') },
  ];
}

/** The announcement's text field: a row of formatting buttons over it, the help beside them. */
export function OfficialComposer({ id, value, onChange, maxLength, disabled, footer }: {
  id: string;
  value: string;
  onChange: (next: string) => void;
  maxLength: number;
  disabled?: boolean;
  footer: ReactNode;
}) {
  const { t: translateUi } = useTranslation('official');
  const actions = getActions(translateUi);
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  // where the selection goes once the formatted text is on screen
  const selection = useRef<[number, number] | null>(null);

  useLayoutEffect(() => {
    const field = fieldRef.current;
    const next = selection.current;
    if (!field || !next) return;
    selection.current = null;
    field.focus();
    field.setSelectionRange(next[0], next[1]);
  }, [value]);

  function run(action: Action) {
    const field = fieldRef.current;
    if (!field || disabled) return;
    const edit = action.apply({ value, start: field.selectionStart, end: field.selectionEnd });
    if (edit.value.length > maxLength) return;
    selection.current = [edit.start, edit.end];
    onChange(edit.value);
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (!(MAC ? event.metaKey : event.ctrlKey) || event.altKey || event.shiftKey) return;
    const action = actions.flat().find((item) => item.keys?.toLowerCase() === event.key.toLowerCase());
    if (!action) return;
    event.preventDefault();
    run(action);
  }

  return (
    <div className="flex min-w-0 flex-col rounded-xl border border-border-default bg-bg-textarea transition-colors focus-within:border-border-strong">
      <div role="toolbar" aria-label={translateUi('formatting')} aria-controls={id} className="flex flex-wrap items-center gap-0.5 border-b border-border-subtle px-1.5 py-1.5">
        {actions.map((group, index) => (
          <div key={index} className="flex items-center gap-0.5">
            {index > 0 && <span aria-hidden className="mx-1 h-5 w-px bg-border-default" />}
            {group.map((action) => {
              const Icon = action.icon;
              const hint = action.keys ? `${action.label} (${MAC ? '⌘' : 'Ctrl+'}${action.keys})` : action.label;
              return (
                <Button key={action.label} type="button" variant="ghost" size="icon-sm" aria-label={action.label} title={hint} disabled={disabled}
                  // keeps the field's selection: the button acts on what is selected there
                  onMouseDown={(event) => event.preventDefault()} onClick={() => run(action)}
                  className="text-text-muted hover:text-text-strong">
                  <Icon size={18} aria-hidden />
                </Button>
              );
            })}
          </div>
        ))}
        <FormattingGuide />
      </div>
      <textarea ref={fieldRef} id={id} value={value} onChange={(event) => onChange(event.target.value)} onKeyDown={onKeyDown} maxLength={maxLength} rows={7} disabled={disabled}
        placeholder={translateUi('writeTheAdSelectASnippetAndUseTheButtonsAbove')}
        className="field-sizing-content max-h-[28rem] min-h-40 w-full resize-none bg-transparent px-3.5 py-3 font-mono text-label leading-relaxed text-text-primary outline-none placeholder:font-sans placeholder:text-text-muted disabled:opacity-50" />
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-border-subtle px-3 py-2.5">{footer}</div>
    </div>
  );
}

function FormattingGuide() {
  const { t: translateUi } = useTranslation('official');
  return (
    <Popover>
      <PopoverTrigger render={<Button type="button" variant="ghost" size="sm" className="ml-auto gap-1.5 text-text-muted hover:text-text-strong" />}>
        <QuestionIcon size={18} aria-hidden />
        {translateUi('formatting')}
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[22rem] max-w-[calc(100vw-2rem)] gap-0 p-0">
        <p className="border-b border-border-subtle px-3.5 pt-3 pb-2.5 text-caption text-text-muted">
          {translateUi('sameChatFormattingNoTitlesTablesOrImages')}
        </p>
        <dl className="app-preview flex flex-col py-1.5 text-label">
          {getGuide(translateUi).map((row) => (
            <div key={row.source} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-center gap-3 px-3.5 py-1.5">
              <dt><code className="font-mono text-caption break-all text-text-muted">{row.source}</code></dt>
              <dd className="min-w-0 text-text-message">
                <MessageText text={row.source} />
                {row.note && <span className="block text-caption text-text-faint">{row.note}</span>}
              </dd>
            </div>
          ))}
        </dl>
      </PopoverContent>
    </Popover>
  );
}
