import i18n from 'i18next';
import adminPtBR from './locales/pt-BR.json';

export function formatUptime(seconds: number, language: string): string {
  const elapsed = Math.max(0, Math.floor(seconds));
  const units = [['day', 86_400], ['hour', 3_600], ['minute', 60], ['second', 1]] as const;
  const [unit, size] = units.find(([, size]) => elapsed >= size) ?? units[3];
  return new Intl.NumberFormat(language, { style: 'unit', unit, unitDisplay: 'long' }).format(Math.floor(elapsed / size));
}

export function formatWhen(iso: string | null | undefined, language: string): string {
  if (!iso) return '-';
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '-' : date.toLocaleString(language, { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

/** Compact date for table cells (`07/10/2026 04:34`): the long form is for detail pages. */
export function formatWhenShort(iso: string | null | undefined, language: string): string {
  if (!iso) return '-';
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '-' : date.toLocaleString(language, { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

/** A date with no time (`07/10/2026`): for columns where the hour adds nothing, like when an account was created. */
export function formatDateShort(iso: string | null | undefined, language: string): string {
  if (!iso) return '-';
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '-' : date.toLocaleDateString(language, { day: '2-digit', month: '2-digit', year: 'numeric' });
}

/** A chart column for a calendar day (`2026-11-28`, already in the admin time zone, so read as UTC):
 * `28/11` under the column, the weekday and date in its tooltip. */
export function chartDay(day: string, language: string): { axisLabel: string; fullLabel: string } {
  const date = new Date(day);
  return {
    axisLabel: date.toLocaleDateString(language, { timeZone: 'UTC', day: '2-digit', month: '2-digit' }),
    fullLabel: date.toLocaleDateString(language, { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' }),
  };
}

/** Every action the audit log names, from the catalog: Portuguese is the source of its keys, and a test on the
 * server checks that each action it records is there. */
export const KNOWN_ACTIONS: readonly string[] = Object.keys(adminPtBR.actions);
const knownActions = new Set(KNOWN_ACTIONS);

export function isKnownAction(action: string): boolean {
  return knownActions.has(action);
}

/** The action's name in `language`, or its code when the catalog has none (an action newer than this build). */
export function actionLabel(action: string, language: string): string {
  return isKnownAction(action) ? i18n.t(`admin:actions.${action}` as never, { lng: language }) : action;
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

const REPORT_TARGET_LABEL = { user: 'Conta', server: 'Servidor', group: 'Grupo', message: 'Mensagem' } as const;

export function reportTargetLabel(target: string, language: string): string {
  const fallback = REPORT_TARGET_LABEL[target as keyof typeof REPORT_TARGET_LABEL] ?? target;
  return i18n.t(`admin:audit.${target}` as never, { defaultValue: fallback, lng: language });
}

const REPORT_RESOLUTION_LABEL: Record<string, string> = {
  no_action: 'Resolvida sem ação', user_suspended: 'Conta suspensa', server_suspended: 'Servidor suspenso', group_suspended: 'Grupo suspenso', message_deleted: 'Mensagem apagada',
};

export function reportResolutionLabel(value: string | null | undefined, language: string): string {
  if (!value) return i18n.t('admin:common.unknown' as never, { lng: language });
  const key = value === 'no_action' ? 'noAction' : value === 'user_suspended' ? 'userSuspended' : value === 'server_suspended' ? 'serverSuspended' : value === 'group_suspended' ? 'groupSuspended' : value === 'message_deleted' ? 'messageDeleted' : null;
  return i18n.t(key ? `admin:resolution.${key}` as never : 'admin:common.unknown' as never, { defaultValue: REPORT_RESOLUTION_LABEL[value] ?? value, lng: language });
}
