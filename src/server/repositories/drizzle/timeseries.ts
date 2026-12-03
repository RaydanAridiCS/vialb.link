import "server-only";
import { sql, type SQL } from "drizzle-orm";
import type { PgColumn, PgTable } from "drizzle-orm/pg-core";
import type { Database } from "@/server/db/client";
import type { Bucket, TimeRange, TimeseriesPoint } from "@/server/domain/types";

/**
 * Rows per hour or day of `range`, with zeros for the empty ones. Buckets are computed on UTC wall-clock time so
 * results do not depend on the database session's TimeZone setting.
 */
export async function zeroFilledSeries(
  db: Database,
  source: { table: PgTable; occurredAt: PgColumn; where: SQL | undefined },
  range: TimeRange,
  bucket: Bucket,
): Promise<TimeseriesPoint[]> {
  const unit = bucket === "hour" ? sql.raw("'hour'") : sql.raw("'day'");
  const step = bucket === "hour" ? sql.raw("interval '1 hour'") : sql.raw("interval '1 day'");
  const rows = await db.execute<{ bucket: Date | string; clicks: number }>(sql`
    with series as (
      select generate_series(
        date_trunc(${unit}, ${range.from.toISOString()}::timestamptz at time zone 'UTC'),
        date_trunc(${unit}, (${range.to.toISOString()}::timestamptz - interval '1 microsecond') at time zone 'UTC'),
        ${step}
      ) as bucket
    ), counts as (
      select date_trunc(${unit}, ${source.occurredAt} at time zone 'UTC') as bucket, count(*)::int as clicks
      from ${source.table}
      where ${source.where}
      group by 1
    )
    select (s.bucket at time zone 'UTC') as bucket, coalesce(c.clicks, 0)::int as clicks
    from series s left join counts c on c.bucket = s.bucket
    order by s.bucket
  `);
  return [...rows].map((row) => ({ bucket: new Date(row.bucket), clicks: Number(row.clicks) }));
}
