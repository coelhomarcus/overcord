import { gte, sql } from 'drizzle-orm';
import type { AnyPgColumn } from 'drizzle-orm/pg-core';
import { db } from '../../db/client.js';
import { reports, servers, users } from '../../db/schema.js';
import { ADMIN_METRICS_TIME_ZONE, adminMetricsDays } from './adminCallMetrics.js';

const INSIGHT_DAYS = 30;
const REPORT_STATUSES = ['open', 'reviewing', 'resolved', 'dismissed'] as const;

type ReportStatus = (typeof REPORT_STATUSES)[number];

// The zone goes in as a literal, not a parameter: the grouped expression must be written the same way in the
// SELECT and the GROUP BY, and each parameter is a placeholder of its own ($1, $4…) that Postgres does not
// treat as the same expression. It is a constant, checked here so it can never carry a quote.
if (!/^[A-Za-z_]+(?:\/[A-Za-z_]+)*$/.test(ADMIN_METRICS_TIME_ZONE)) throw new Error('ADMIN_METRICS_TIME_ZONE must be an IANA zone name');
const ZONE = sql.raw(`'${ADMIN_METRICS_TIME_ZONE}'`);

/** Day of a timestamp column in the admin calendar, as the `YYYY-MM-DD` that adminMetricsDays lists. */
export const localDay = (column: AnyPgColumn) =>
  sql<string>`to_char(${column} at time zone ${ZONE}, 'YYYY-MM-DD')`;

/** Midnight of a calendar day in the admin time zone, as an instant. */
export const dayStart = (day: string) => sql`(${day}::date)::timestamp at time zone ${ZONE}`;

/** Growth and moderation figures for the administration charts: accounts and servers created
 * per day over the last 30 days, the instance's server totals and the report queue by status.
 * Every count reads an indexed column or a small table; nothing here scans messages. */
export async function getAdminInsights(now = new Date()) {
  const days = adminMetricsDays(now, INSIGHT_DAYS);
  const since = dayStart(days[0]!);
  const accountDay = localDay(users.createdAt);
  const serverDay = localDay(servers.createdAt);
  const [accountRows, serverRows, serverTotals, reportRows] = await Promise.all([
    db.select({ day: accountDay, n: sql<number>`count(*)::int` }).from(users).where(gte(users.createdAt, since)).groupBy(accountDay),
    db.select({ day: serverDay, n: sql<number>`count(*)::int` }).from(servers).where(gte(servers.createdAt, since)).groupBy(serverDay),
    db.select({
      total: sql<number>`count(*)::int`,
      suspended: sql<number>`count(*) filter (where ${servers.status} = 'suspended')::int`,
    }).from(servers),
    db.select({ status: reports.status, n: sql<number>`count(*)::int` }).from(reports).groupBy(reports.status),
  ]);
  const accountsByDay = new Map(accountRows.map((row) => [row.day, row.n]));
  const serversByDay = new Map(serverRows.map((row) => [row.day, row.n]));
  const reportCounts = Object.fromEntries(REPORT_STATUSES.map((status) => [status, 0])) as Record<ReportStatus, number>;
  for (const row of reportRows) {
    if ((REPORT_STATUSES as readonly string[]).includes(row.status)) reportCounts[row.status as ReportStatus] = row.n;
  }
  return {
    timeZone: ADMIN_METRICS_TIME_ZONE,
    days: days.map((day) => ({ day, accounts: accountsByDay.get(day) ?? 0, servers: serversByDay.get(day) ?? 0 })),
    servers: { total: serverTotals[0]?.total ?? 0, suspended: serverTotals[0]?.suspended ?? 0 },
    reports: reportCounts,
  };
}
