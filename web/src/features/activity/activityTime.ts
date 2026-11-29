import { plural } from '@/shared/lib/plural';

/** How long an activity has run, as a stopwatch reads: "0:42", "41:28", "1:19:35". */
export function formatActivityTimer(elapsedMs: number): string {
  const total = Math.max(0, Math.floor(elapsedMs / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const ss = String(seconds).padStart(2, '0');
  if (!hours) return `${minutes}:${ss}`;
  return `${hours}:${String(minutes).padStart(2, '0')}:${ss}`;
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const WEEK = 7 * DAY;
const MONTH = 30 * DAY;
const YEAR = 365 * DAY;

/** How long ago something was last played, in the largest whole unit: "1h atrás", "2d atrás", "Há 2 sem.". */
export function playedAgo(elapsedMs: number): string {
  const ms = Math.max(0, elapsedMs);
  if (ms < MINUTE) return 'Agora há pouco';
  if (ms < HOUR) return `${Math.floor(ms / MINUTE)} min atrás`;
  if (ms < DAY) return `${Math.floor(ms / HOUR)}h atrás`;
  if (ms < WEEK) return `${Math.floor(ms / DAY)}d atrás`;
  if (ms < MONTH) return `Há ${Math.floor(ms / WEEK)} sem.`;
  if (ms < YEAR) {
    const months = Math.floor(ms / MONTH);
    return plural(months, `Há ${months} mês`, `Há ${months} meses`);
  }
  const years = Math.floor(ms / YEAR);
  return plural(years, `Há ${years} ano`, `Há ${years} anos`);
}
