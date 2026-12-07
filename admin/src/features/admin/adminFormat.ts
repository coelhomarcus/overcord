import { i18n as uiI18n } from '@/shared/i18n';
import { currentLocale } from '@/shared/lib/locale';
import { AUDIT_ACTION_NAMES } from './auditActionNames';

export function formatUptime(seconds: number): string {
  const elapsed = Math.max(0, Math.floor(seconds));
  const units = [['day', 86_400], ['hour', 3_600], ['minute', 60], ['second', 1]] as const;
  const [unit, size] = units.find(([, size]) => elapsed >= size) ?? units[3];
  return new Intl.NumberFormat(currentLocale(), { style: 'unit', unit, unitDisplay: 'long' }).format(Math.floor(elapsed / size));
}

export function formatWhen(iso: string | null | undefined): string {
  if (!iso) return '-';
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '-' : date.toLocaleString(currentLocale(), { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

/** Compact date for table cells (`07/10/2026 04:34`): the long form is for detail pages. */
export function formatWhenShort(iso: string | null | undefined, locale: string = currentLocale()): string {
  if (!iso) return '-';
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '-' : date.toLocaleString(locale, { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

/** A date with no time (`07/10/2026`): for columns where the hour adds nothing, like when an account was created. */
export function formatDateShort(iso: string | null | undefined): string {
  if (!iso) return '-';
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '-' : date.toLocaleDateString(currentLocale(), { day: '2-digit', month: '2-digit', year: 'numeric' });
}

/** A chart column for a calendar day (`2026-11-28`, already in the admin time zone, so read as UTC):
 * `28/11` under the column, the weekday and date in its tooltip. */
export function chartDay(day: string, locale: string = currentLocale()): { axisLabel: string; fullLabel: string } {
  const date = new Date(day);
  return {
      axisLabel: date.toLocaleDateString(locale, { timeZone: 'UTC', day: '2-digit', month: '2-digit' }),
      fullLabel: date.toLocaleDateString(locale, { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' }),
    };
  }

/** Every action the audit log names. A test on the server checks that each action it records is there. */
export const KNOWN_ACTIONS: readonly string[] = Object.keys(AUDIT_ACTION_NAMES);

export function isKnownAction(action: string): boolean {
  return Object.hasOwn(AUDIT_ACTION_NAMES, action);
}

/** The action's name, or its code when it has none (an action newer than this build). */
export function actionLabel(action: string): string {
  return isKnownAction(action) ? uiI18n.t(`audit:${AUDIT_ACTION_NAMES[action as keyof typeof AUDIT_ACTION_NAMES]}`) : action;
}

/** A local calendar day (`yyyy-mm-dd`, as a date input gives it), or null when it is not a real date. */
function parseDay(day: string): { y: number; m: number; d: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!match) return null;
  const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(y, m - 1, d);
  // 2026-02-31 would silently roll over to March: reject it instead
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d ? { y, m, d } : null;
}

/** Start of a local calendar day as an ISO instant. */
export function dayStartIso(day: string): string | undefined {
  const parsed = parseDay(day);
  return parsed ? new Date(parsed.y, parsed.m - 1, parsed.d).toISOString() : undefined;
}

/** The instant just after a local calendar day ends — the EXCLUSIVE upper bound
 * the server expects for "up to and including this day". */
export function nextDayStartIso(day: string): string | undefined {
  const parsed = parseDay(day);
  return parsed ? new Date(parsed.y, parsed.m - 1, parsed.d + 1).toISOString() : undefined;
}

function getTargetLabel(translate = uiI18n.getFixedT(null, 'adminUi')): Partial<Record<string, string>> {
  return {
  user: translate('optionAccount'), account: translate('optionAccount'), server: translate('optionServer'), webhook: 'Webhook', group: translate('optionGroup'), bot: 'Bot', message: translate('optionMessage'),
  report: translate('optionReport'), system: 'Sistema',
};
}

export function reportTargetLabel(target: string): string {
  return getTargetLabel()[target] ?? target;
}

function getReportResolutionLabel(translate = uiI18n.getFixedT(null, 'adminUi')): Record<string, string> {
  return {
    no_action: translate('optionResolvedWithoutAction'), user_suspended: translate('optionAccountSuspended'), server_suspended: translate('optionSuspendedServer'), group_suspended: translate('optionSuspendedGroup'), message_deleted: translate('optionMessageDeleted'),
  };
}

export function reportResolutionLabel(value: string | null | undefined): string {
  if (!value) return 'desconhecido';
  return getReportResolutionLabel()[value] ?? value;
}

/** Account, report and role states as the panel names them; anything else shows as sent. */
export function getStatusLabel(translate = uiI18n.getFixedT(null, 'adminUi')): Partial<Record<string, string>> {
  return {
    active: translate('optionActive'), suspended: 'Suspenso', open: 'Aberta', reviewing: translate('optionUnderReview'), resolved: 'Resolvida', dismissed: 'Dispensada',
    admin: 'Admin', user: translate('optionUser'), failed: translate('optionFailed'),
  };
}
