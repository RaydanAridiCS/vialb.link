import "server-only";
import { and, asc, eq, gte, inArray, lt, sql, type SQL } from "drizzle-orm";
import type { Database } from "@/server/db/client";
import { bioViews } from "@/server/db/schema";
import type {
  BioViewDimension,
  Bucket,
  DimensionCount,
  NewBioView,
  TimeRange,
  TimeseriesPoint,
} from "@/server/domain/types";
import type { IBioViewRepository } from "@/server/repositories/bio-view.repository";
import { zeroFilledSeries } from "./timeseries";

/** Whitelisted dimension to column mapping; user input never reaches SQL identifiers. */
const COLUMNS = {
  country: bioViews.country,
  referrer_host: bioViews.referrerHost,
  device_type: bioViews.deviceType,
} as const satisfies Record<BioViewDimension, unknown>;

function within(userId: string, range: TimeRange): SQL | undefined {
  return and(
    eq(bioViews.userId, userId),
    gte(bioViews.occurredAt, range.from),
    lt(bioViews.occurredAt, range.to),
  );
}

export class DrizzleBioViewRepository implements IBioViewRepository {
  constructor(private readonly db: Database) {}

  async record(view: NewBioView): Promise<void> {
    await this.db.insert(bioViews).values(view);
  }

  async summary(userId: string, range: TimeRange): Promise<{ views: number; visitors: number }> {
    const [row] = await this.db
      .select({
        views: sql<number>`count(*)::int`,
        visitors: sql<number>`count(distinct ${bioViews.visitorHash})::int`,
      })
      .from(bioViews)
      .where(within(userId, range));
    return { views: Number(row?.views ?? 0), visitors: Number(row?.visitors ?? 0) };
  }

  timeseries(userId: string, range: TimeRange, bucket: Bucket): Promise<TimeseriesPoint[]> {
    return zeroFilledSeries(
      this.db,
      { table: bioViews, occurredAt: bioViews.occurredAt, where: within(userId, range) },
      range,
      bucket,
    );
  }

  async top(
    userId: string,
    range: TimeRange,
    dimension: BioViewDimension,
    limit: number,
  ): Promise<DimensionCount[]> {
    const value = sql<string>`coalesce(nullif(${COLUMNS[dimension]}, ''), 'Unknown')`;
    const rows = await this.db
      .select({ value, clicks: sql<number>`count(*)::int` })
      .from(bioViews)
      .where(within(userId, range))
      .groupBy(value)
      .orderBy(sql`count(*) desc`, value)
      .limit(limit);
    return rows.map((row) => ({ value: row.value, clicks: Number(row.clicks) }));
  }

  async deleteOlderThan(cutoff: Date, limit: number): Promise<number> {
    const oldest = this.db
      .select({ id: bioViews.id })
      .from(bioViews)
      .where(lt(bioViews.occurredAt, cutoff))
      .orderBy(asc(bioViews.occurredAt))
      .limit(limit);
    const removed = await this.db
      .delete(bioViews)
      .where(inArray(bioViews.id, oldest))
      .returning({ id: bioViews.id });
    return removed.length;
  }
}
