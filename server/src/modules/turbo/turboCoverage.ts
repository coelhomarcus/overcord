/** One grant's period, as the coverage rule reads it. */
export interface TurboPeriod {
  startsAt: Date;
  endsAt: Date;
}

/** When the account's Turbo ends, or null when it has none at `now`. Grants that touch or overlap
 * chain into one stretch (a grant added while another runs starts where that one ends), so the end is
 * the last grant reached without a gap from `now`. A grant that starts later, after a gap, does not
 * count yet: the account has no Turbo until it begins. Revoked grants are left out by the caller. */
export function coverageEnd(periods: readonly TurboPeriod[], now: Date): Date | null {
  let end = now.getTime();
  const sorted = [...periods].sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  for (const period of sorted) {
    if (period.startsAt.getTime() > end) break;
    end = Math.max(end, period.endsAt.getTime());
  }
  return end > now.getTime() ? new Date(end) : null;
}

/** Where a new grant starts: now, or where the Turbo the account already holds ends, so bought or
 * granted time adds up instead of overlapping. */
export function nextGrantStart(periods: readonly TurboPeriod[], now: Date): Date {
  return coverageEnd(periods, now) ?? now;
}
