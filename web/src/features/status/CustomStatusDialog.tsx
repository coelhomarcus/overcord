import { i18n as uiI18n } from '@/shared/i18n';
import { useTranslation } from 'react-i18next';
import { useEffect, useId, useState, type FormEvent } from 'react';
import { SmileyIcon, XIcon } from '@/shared/ui/icons';
import { Button } from '@/shared/ui/primitives/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/primitives/dialog';
import { Input } from '@/shared/ui/primitives/input';
import { Label } from '@/shared/ui/primitives/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/shared/ui/primitives/popover';
import { EmojiPicker } from '@/features/emoji/EmojiPicker';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/primitives/select';
import { useRoom } from '@/state/RoomContext';
import { timeOptions, useTimeFormat } from '@/shared/lib/timeFormat';
import { EXPIRY_CHOICES, expiresAtFor, liveCustomStatus, type ExpiryChoice } from './statusDisplay';
import { Emoji } from '@/features/emoji/Emoji';
import { currentLocale } from '@/shared/lib/locale';

function getCustomExpiry(translate = uiI18n.getFixedT(null, 'status')) {
  return {
    '30m': translate('optionMinutes'),
    '1h': translate('optionHour'),
    '4h': translate('optionHours'),
    today: translate('optionToday'),
    never: translate('optionDoNotClean'),
  } as const;
}

/** Mirrors CUSTOM_STATUS_TEXT_MAX on the server (modules/presence/userStatus.ts). */
const CUSTOM_STATUS_TEXT_MAX = 128;
/** "keep" leaves an existing expiry as it was: it was picked against a clock that has moved on since. */
type ExpiryValue = ExpiryChoice | 'keep';

export function CustomStatusDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { t: translateUi } = useTranslation('status');
  const timeFormat = useTimeFormat();
  const { ownStatus, setPresence } = useRoom('ownStatus', 'setPresence');
  const current = liveCustomStatus(ownStatus.customStatus);
  const [emoji, setEmoji] = useState('');
  const [text, setText] = useState('');
  const [expiry, setExpiry] = useState<ExpiryValue>('today');
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const textId = useId();
  const expiryId = useId();

  // a fresh draft from what is set now, every time the editor opens
  useEffect(() => {
    if (!open) return;
    setEmoji(current?.emoji ?? '');
    setText(current?.text ?? '');
    setExpiry(current ? (current.expiresAt ? 'keep' : 'never') : 'today');
    setError(null);
    setSaving(false);
    // only on opening, not on every status update while editing
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const expiryLabel = (value: ExpiryValue) => (value === 'keep' && current?.expiresAt
    ? translateUi('upToValue1', { value1: new Date(current.expiresAt).toLocaleTimeString(currentLocale(), timeOptions(timeFormat)) })
    : getCustomExpiry(translateUi)[value === 'keep' ? 'never' : value]);

  async function save(next: { emoji: string; text: string } | null) {
    setSaving(true);
    setError(null);
    const trimmed = next && { emoji: next.emoji, text: next.text.trim() };
    const customStatus = trimmed && (trimmed.emoji || trimmed.text)
      ? { ...trimmed, expiresAt: expiry === 'keep' ? current?.expiresAt ?? null : expiresAtFor(expiry) }
      : null;
    try {
      await setPresence({ customStatus });
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : translateUi('unableToChangeYourStatusTryAgain'));
    } finally {
      setSaving(false);
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void save({ emoji, text });
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!saving) onOpenChange(next); }}>
      <DialogContent className="gap-0 p-0 text-text-primary sm:max-w-md">
        <form onSubmit={onSubmit} className="flex flex-col">
          <DialogHeader className="px-5 pt-5 pb-3">
            <DialogTitle className="text-title">{translateUi('customStatus')}</DialogTitle>
            <DialogDescription>{translateUi('appearsToThoseWhoSeeYouOnlineInTheProfileIn')}</DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-4 px-5 pb-5">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={textId} className="text-label font-medium text-text-secondary">{translateUi('text')}</Label>
              <div className="flex h-10 items-center gap-1 rounded-md border border-border-strong bg-fill-subtle pr-1 pl-1 focus-within:ring-3 focus-within:ring-ring/50">
                <Popover open={emojiOpen} onOpenChange={setEmojiOpen}>
                  <PopoverTrigger
                    type="button"
                    aria-label={emoji ? translateUi('chooseEmojiEmoji', { emoji }) : translateUi('chooseEmoji')}
                    className="grid size-8 flex-none place-items-center rounded-md text-text-muted transition-colors hover:bg-fill-hover hover:text-text-primary"
                  >
                    {/* off-scale: an emoji glyph, sized like the icon it stands in for */}
                    {emoji ? <span className="text-[20px] leading-none"><Emoji emoji={emoji} /></span> : <SmileyIcon size={20} />}
                  </PopoverTrigger>
                  <PopoverContent className="w-[22rem] max-w-[calc(100vw-1rem)] p-0" side="bottom" align="start">
                    {/* a status shows on every server, to people outside them: Unicode only */}
                    <EmojiPicker className="h-96" allowCustom={false} onPick={(pick) => { setEmoji(pick.text); setEmojiOpen(false); }} />
                  </PopoverContent>
                </Popover>
                <Input
                  id={textId}
                  value={text}
                  maxLength={CUSTOM_STATUS_TEXT_MAX}
                  placeholder={translateUi('whatSGoingOn')}
                  onChange={(event) => setText(event.target.value)}
                  autoComplete="off"
                  className="h-8 min-w-0 flex-1 border-0 bg-transparent px-1 shadow-none focus-visible:ring-0"
                />
                {(emoji || text) && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-label={translateUi('clearStatus')}
                    onClick={() => { setEmoji(''); setText(''); }}
                    className="relative touch-target rounded-md text-text-muted"
                  >
                    <XIcon size={14} />
                  </Button>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor={expiryId} className="text-label font-medium text-text-secondary">{translateUi('clearAfter')}</Label>
              <Select value={expiry} onValueChange={(value) => { if (value) setExpiry(value as ExpiryValue); }}>
                <SelectTrigger id={expiryId} className="h-10 w-full text-body">
                  <SelectValue>{() => expiryLabel(expiry)}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {current?.expiresAt && <SelectItem value="keep">{expiryLabel('keep')}</SelectItem>}
                  {EXPIRY_CHOICES.map((choice) => <SelectItem key={choice} value={choice}>{expiryLabel(choice)}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            {error && <p role="alert" className="text-label text-red-text">{error}</p>}
          </div>

          <DialogFooter className="flex-row items-center gap-3 border-t border-border px-5 py-4">
            {current && (
              <Button type="button" variant="ghost" size="lg" disabled={saving} onClick={() => void save(null)} className="mr-auto text-red-text">
                {translateUi('clearStatus')}
              </Button>
            )}
            <Button type="button" variant="secondary" size="lg" disabled={saving} onClick={() => onOpenChange(false)} className={current ? '' : 'ml-auto'}>
              {translateUi('cancel')}
            </Button>
            <Button type="submit" size="lg" disabled={saving}>
              {saving ? translateUi('saving') : translateUi('save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
