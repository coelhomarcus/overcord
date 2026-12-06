import { LOCALE } from '@/shared/lib/locale';
import { AUDIT_ACTION_NAMES } from './auditActionNames';

export function formatUptime(seconds: number): string {
  const elapsed = Math.max(0, Math.floor(seconds));
  const units = [['day', 86_400], ['hour', 3_600], ['minute', 60], ['second', 1]] as const;
  const [unit, size] = units.find(([, size]) => elapsed >= size) ?? units[3];
  return new Intl.NumberFormat(LOCALE, { style: 'unit', unit, unitDisplay: 'long' }).format(Math.floor(elapsed / size));
}

export function formatWhen(iso: string | null | undefined): string {
  if (!iso) return '-';
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '-' : date.toLocaleString(LOCALE, { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

/** Compact date for table cells (`07/10/2026 04:34`): the long form is for detail pages. */
export function formatWhenShort(iso: string | null | undefined, locale: string = LOCALE): string {
  if (!iso) return '-';
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '-' : date.toLocaleString(locale, { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

/** A date with no time (`07/10/2026`): for columns where the hour adds nothing, like when an account was created. */
export function formatDateShort(iso: string | null | undefined): string {
  if (!iso) return '-';
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '-' : date.toLocaleDateString(LOCALE, { day: '2-digit', month: '2-digit', year: 'numeric' });
}

/** A chart column for a calendar day (`2026-11-28`, already in the admin time zone, so read as UTC):
 * `28/11` under the column, the weekday and date in its tooltip. */
export function chartDay(day: string, locale: string = LOCALE): { axisLabel: string; fullLabel: string } {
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
  return isKnownAction(action) ? AUDIT_ACTION_NAMES[action]! : action;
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

const TARGET_LABEL: Partial<Record<string, string>> = {
  user: 'Conta', account: 'Conta', server: 'Servidor', webhook: 'Webhook', group: 'Grupo', bot: 'Bot', message: 'Mensagem',
  report: 'Denúncia', system: 'Sistema',
};

export function reportTargetLabel(target: string): string {
  return TARGET_LABEL[target] ?? target;
}

const REPORT_RESOLUTION_LABEL: Record<string, string> = {
  no_action: 'Resolvida sem ação', user_suspended: 'Conta suspensa', server_suspended: 'Servidor suspenso', group_suspended: 'Grupo suspenso', message_deleted: 'Mensagem apagada',
};

export function reportResolutionLabel(value: string | null | undefined): string {
  if (!value) return 'desconhecido';
  return REPORT_RESOLUTION_LABEL[value] ?? value;
}

/** Account, report and role states as the panel names them; anything else shows as sent. */
export const STATUS_LABEL: Partial<Record<string, string>> = {
  active: 'Ativo', suspended: 'Suspenso', open: 'Aberta', reviewing: 'Em análise', resolved: 'Resolvida', dismissed: 'Dispensada',
  admin: 'Admin', user: 'Usuário', failed: 'falhou',
};
