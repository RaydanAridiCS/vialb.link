import type {
  BioViewDimension,
  Bucket,
  DimensionCount,
  NewBioView,
  TimeRange,
  TimeseriesPoint,
} from "@/server/domain/types";
import type { IBioViewRepository } from "@/server/repositories/bio-view.repository";

const FIELDS = {
  country: "country",
  referrer_host: "referrerHost",
  device_type: "deviceType",
} as const satisfies Record<BioViewDimension, keyof NewBioView>;

export class InMemoryBioViewRepository implements IBioViewRepository {
  rows: NewBioView[] = [];

  async record(view: NewBioView): Promise<void> {
    this.rows.push({ ...view });
  }

  private within(userId: string, range: TimeRange): NewBioView[] {
    return this.rows.filter(
      (v) => v.userId === userId && v.occurredAt >= range.from && v.occurredAt < range.to,
    );
  }

  async summary(userId: string, range: TimeRange): Promise<{ views: number; visitors: number }> {
    const rows = this.within(userId, range);
    return { views: rows.length, visitors: new Set(rows.map((v) => v.visitorHash)).size };
  }

  async timeseries(userId: string, range: TimeRange, bucket: Bucket): Promise<TimeseriesPoint[]> {
    const step = bucket === "hour" ? 3_600_000 : 86_400_000;
    const floor = (d: Date) => Math.floor(d.getTime() / step) * step;
    const rows = this.within(userId, range);
    const points: TimeseriesPoint[] = [];
    for (let t = floor(range.from); t < range.to.getTime(); t += step) {
      points.push({ bucket: new Date(t), clicks: rows.filter((v) => floor(v.occurredAt) === t).length });
    }
    return points;
  }

  async top(
    userId: string,
    range: TimeRange,
    dimension: BioViewDimension,
    limit: number,
  ): Promise<DimensionCount[]> {
    const counts = new Map<string, number>();
    for (const view of this.within(userId, range)) {
      const value = view[FIELDS[dimension]] || "Unknown";
      counts.set(value, (counts.get(value) ?? 0) + 1);
    }
    return [...counts]
      .map(([value, clicks]) => ({ value, clicks }))
      .sort((a, b) => b.clicks - a.clicks || a.value.localeCompare(b.value))
      .slice(0, limit);
  }

  async deleteOlderThan(cutoff: Date, limit: number): Promise<number> {
    const old = this.rows
      .filter((v) => v.occurredAt < cutoff)
      .sort((a, b) => a.occurredAt.getTime() - b.occurredAt.getTime())
      .slice(0, limit);
    this.rows = this.rows.filter((v) => !old.includes(v));
    return old.length;
  }
}
