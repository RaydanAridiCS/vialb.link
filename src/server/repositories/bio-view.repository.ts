import type {
  BioViewDimension,
  Bucket,
  DimensionCount,
  NewBioView,
  TimeRange,
  TimeseriesPoint,
} from "@/server/domain/types";

/** Visits to bio pages. Bots are never recorded, so nothing here has to leave them out. */
export interface IBioViewRepository {
  record(view: NewBioView): Promise<void>;
  summary(userId: string, range: TimeRange): Promise<{ views: number; visitors: number }>;
  /** Zero-filled series bucketed by hour or day (UTC); `clicks` holds the number of views. */
  timeseries(userId: string, range: TimeRange, bucket: Bucket): Promise<TimeseriesPoint[]>;
  /** The most frequent values; `clicks` holds the number of views. */
  top(
    userId: string,
    range: TimeRange,
    dimension: BioViewDimension,
    limit: number,
  ): Promise<DimensionCount[]>;
  /** Deletes up to `limit` views recorded before `cutoff`, oldest first; returns how many went. */
  deleteOlderThan(cutoff: Date, limit: number): Promise<number>;
}
