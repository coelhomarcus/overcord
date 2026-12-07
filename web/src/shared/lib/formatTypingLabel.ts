import { i18n as uiI18n } from '@/shared/i18n';
import { currentLocale } from '@/shared/lib/locale';


// Caps at naming 3 people (matches the avatar stack in TypingIndicator.tsx,
// same rolling-name threshold Discord/Fluxer use) — beyond that a growing
// list of names reads worse than a plain count, so it falls back to a
// generic line instead of "Ana and 7 more are typing...".
const MAX_NAMED = 3;

/** "Ana is typing...", "Ana and Bia are typing...", "Ana, Bia and Caio are
 * typing...", or, beyond 3 people, "Several people are typing...". */
export function formatTypingLabel(names: string[]): string | null {
  if (names.length === 0) return null;
  if (names.length === 1) return uiI18n.t('sharedUi:value1IsTyping', { value1: names[0] });
  if (names.length <= MAX_NAMED) {
    return uiI18n.t('sharedUi:value1AreTyping', { value1: new Intl.ListFormat(currentLocale(), { style: 'long', type: 'conjunction' }).format(names) });
  }
  return uiI18n.t('sharedUi:aLotOfPeopleAreTyping');
}
