import { i18n as uiI18n } from '@/shared/i18n';
import { useTranslation } from 'react-i18next';
import { useState, type ReactNode } from 'react';
import { HashIcon, PlusIcon, SpeakerHighIcon, XIcon } from '@/shared/ui/icons';

import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/primitives/dialog';
import { Button } from '@/shared/ui/primitives/button';
import { Switch } from '@/shared/ui/primitives/switch';
import { DateRangePicker } from '@/shared/ui/primitives/date-picker';
import { Avatar } from '@/shared/Avatar';
import { todayKey } from '@/shared/lib/calendarDay';
import { cn } from '@/shared/lib/utils';
import { useRoom, useRoomState } from '@/state/RoomContext';
import {
  CONTENT_KINDS, EMPTY_QUERY, activeFilterCount, setTokens, tokensOf, type AuthorType, type ContentKind, type SearchQuery, type SearchScope, type TokenKey,
} from './searchQuery';
import { KIND_ICONS, searchableChannels } from './searchOptions';
import { MultiSelect, type MultiSelectOption } from './MultiSelect';
import { useSearchMembers } from './useSearchMembers';
import { getContentKindLabel } from './searchText';

function getDialogAuthorType(translate = uiI18n.getFixedT(null, 'search')) {
  return {
    label: uiI18n.t('search:authorType'),
    hint: translate('optionWhoSentTheMessage'),
    user: translate('optionPerson'),
    bot: 'Bot',
  } as const;
}

/** Discord's "Filtros": every filter at once, as pickers. Nothing changes
 * until "Aplicar filtros", which runs the search with them. */
export function SearchFiltersDialog({ open, onOpenChange, scope, initial, onApply }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  scope: SearchScope;
  initial: SearchQuery;
  onApply: (query: SearchQuery) => void;
}) {
  const { t: translateUi } = useTranslation('search');
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-[calc(100%-2rem)] grid-rows-[auto_minmax(0,1fr)_auto] gap-0 overflow-hidden bg-bg-modal p-0 sm:max-w-[33rem]">
        <DialogHeader className="border-b border-border-default px-6 py-5 pr-12">
          <DialogTitle className="text-title font-semibold text-text-strong">{translateUi('filters')}</DialogTitle>
        </DialogHeader>
        {/* remounted per opening: what was left unapplied last time is gone */}
        {open && <FiltersForm scope={scope} initial={initial} onApply={(query) => { onApply(query); onOpenChange(false); }} onCancel={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function FiltersForm({ scope, initial, onApply, onCancel }: { scope: SearchScope; initial: SearchQuery; onApply: (query: SearchQuery) => void; onCancel: () => void }) {
  const { t: translateUi } = useTranslation('search');
  const { conversations } = useRoom('conversations');
  const { me } = useRoomState('me');
  const [draft, setDraft] = useState(initial);
  const [dateShown, setDateShown] = useState(!!(initial.dateFrom || initial.dateTo));
  const members = useSearchMembers(scope, true);
  const serverId = 'serverId' in scope ? scope.serverId : null;
  const channels = searchableChannels(conversations, serverId);
  const example = me.name || 'usuario';

  const memberOptions: MultiSelectOption[] = members.map((user) => ({
    value: user.id,
    label: user.displayName,
    keywords: user.username,
    chipIcon: <Avatar id={user.id} name={user.displayName} avatar={user.avatar} avatarColor={user.avatarColor} size={16} className="flex-none" />,
    row: (
      <span className="flex min-w-0 items-center gap-2">
        <Avatar id={user.id} name={user.displayName} avatar={user.avatar} avatarColor={user.avatarColor} size={24} className="flex-none" />
        <span className="truncate font-medium">{user.displayName}</span>
        <span className="ml-auto truncate text-label text-text-muted">{user.username}</span>
      </span>
    ),
  }));
  const channelOptions: MultiSelectOption[] = channels.map((channel) => {
    const Icon = channel.type === 'voice' ? SpeakerHighIcon : HashIcon;
    return { value: channel.id, label: channel.title, row: <span className="flex min-w-0 items-center gap-2"><Icon size={18} className="flex-none text-text-muted" /><span className="truncate">{channel.title}</span></span> };
  });
  const kindOptions: MultiSelectOption[] = CONTENT_KINDS.map((kind) => {
    const Icon = KIND_ICONS[kind];
    return { value: kind, label: getContentKindLabel(translateUi)[kind], row: <span className="flex items-center gap-2"><Icon size={18} className="flex-none text-text-muted" />{getContentKindLabel(translateUi)[kind]}</span> };
  });

  const values = (key: TokenKey) => tokensOf(draft, key).map((token) => token.value);
  // the chips keep a label: a user's username, a channel's name
  const pick = (key: TokenKey, options: MultiSelectOption[], labelOf: (value: string) => string) => (next: string[]) => {
    setDraft((current) => setTokens(current, key, next.filter((v) => options.some((o) => o.value === v)).map((value) => ({ key, value, label: labelOf(value) }))));
  };
  const usernameOf = (id: string) => members.find((u) => u.id === id)?.username ?? id;
  const channelNameOf = (id: string) => channels.find((c) => c.id === id)?.title ?? id;
  const count = activeFilterCount(draft);
  const apply = () => onApply(draft);
  const toggleAuthorType = (type: AuthorType) => setDraft((current) => ({
    ...current,
    authorTypes: current.authorTypes.includes(type) ? current.authorTypes.filter((t) => t !== type) : [...current.authorTypes, type],
  }));

  return (
    <>
      <div className="flex min-h-0 flex-col gap-6 overflow-y-auto px-6 py-5">
        <Field label={translateUi('from')} hint={translateUi('sentByOneOfTheSelectedUsers')}>
          <MultiSelect label={translateUi('from')} placeholder={translateUi('eGExample', { example })} options={memberOptions} value={values('from')} onChange={pick('from', memberOptions, usernameOf)} onSubmit={apply} />
        </Field>
        {serverId && (
          <Field label={translateUi('in')} hint={translateUi('sentOnOneOfTheSelectedChannels')}>
            <MultiSelect label={translateUi('in')} placeholder={translateUi('eGValue1', { value1: channels[0]?.title ?? 'geral' })} options={channelOptions} value={values('in')} onChange={pick('in', channelOptions, channelNameOf)} onSubmit={apply} />
          </Field>
        )}
        <Field label={translateUi('contains')} hint={translateUi('includesOneOfTheSelectedDataTypes')}>
          <MultiSelect label={translateUi('contains')} placeholder={translateUi('anyContent')} options={kindOptions} value={values('has')} onChange={pick('has', kindOptions, (kind) => kind as ContentKind)} onSubmit={apply} />
        </Field>
        <Field label={translateUi('entries')} hint={translateUi('mentionOneOfTheSelectedUsers')}>
          <MultiSelect label={translateUi('entries')} placeholder={translateUi('eGExample', { example })} options={memberOptions} value={values('mentions')} onChange={pick('mentions', memberOptions, usernameOf)} onSubmit={apply} />
        </Field>
        <Field label={translateUi('date')} hint={translateUi('whenTheMessageWasSent')}>
          {dateShown ? (
            <div className="flex items-center gap-2">
              <DateRangePicker
                label={translateUi('period')}
                value={{ from: draft.dateFrom, to: draft.dateTo }}
                max={todayKey()}
                className="min-w-0 flex-1"
                onChange={({ from, to }) => setDraft((current) => ({ ...current, dateFrom: from, dateTo: to }))}
              />
              <Button type="button" variant="ghost" size="icon" aria-label={translateUi('removeDate')} onClick={() => { setDateShown(false); setDraft((current) => ({ ...current, dateFrom: '', dateTo: '' })); }}>
                <XIcon size={18} />
              </Button>
            </div>
          ) : (
            <Button type="button" variant="secondary" className="w-full" onClick={() => setDateShown(true)}>
              <PlusIcon size={18} />{translateUi('addDate')}
            </Button>
          )}
        </Field>
        <Field label={translateUi('authorType')} hint={translateUi('whoSentTheMessage')}>
          <div className="flex gap-2">
            {(['user', 'bot'] as AuthorType[]).map((type) => (
              <button
                key={type}
                type="button"
                aria-pressed={draft.authorTypes.includes(type)}
                onClick={() => toggleAuthorType(type)}
                className={cn('h-9 flex-1 rounded-lg border px-3 text-body transition-colors focus-ring',
                  draft.authorTypes.includes(type) ? 'border-border-accent bg-accent-primary/15 text-text-strong' : 'border-border-field text-text-secondary hover:border-border-strong')}
              >
                {getDialogAuthorType(translateUi)[type]}
              </button>
            ))}
          </div>
        </Field>
        <div className="flex items-center justify-between gap-4">
          <div className="flex flex-col">
            <span className="text-body font-semibold text-text-strong">{translateUi('pinned')}</span>
            <span className="text-label text-text-muted">{translateUi('openMessage3')}</span>
          </div>
          <Switch checked={draft.pinned} onCheckedChange={(pinned) => setDraft((current) => ({ ...current, pinned }))} aria-label={translateUi('pinned')} />
        </div>
      </div>
      <DialogFooter className="flex-row items-center border-t border-border-default px-6 py-4 sm:justify-between">
        <Button type="button" variant="link" className="mr-auto px-0" disabled={!count} onClick={() => { setDraft({ ...EMPTY_QUERY, text: draft.text }); setDateShown(false); }}>
          {count ? translateUi('clearFiltersCount', { count }) : translateUi('clearFilters')}
        </Button>
        <Button type="button" variant="secondary" onClick={onCancel}>{translateUi('cancel')}</Button>
        <Button type="button" onClick={apply}>{translateUi('applyFilters')}</Button>
      </DialogFooter>
    </>
  );
}

function Field({ label, hint, children }: { label: string; hint: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <div className="flex flex-col">
        <h3 className="text-body font-semibold text-text-strong">{label}</h3>
        <p className="text-label text-text-muted">{hint}</p>
      </div>
      {children}
    </section>
  );
}
