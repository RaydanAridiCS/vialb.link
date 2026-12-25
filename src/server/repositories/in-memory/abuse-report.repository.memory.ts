import { v7 as uuidv7 } from "uuid";
import type {
  NewAbuseReport,
  OpenReportCase,
  Page,
  ReportOutcome,
  ReportTarget,
} from "@/server/domain/types";
import { NOTES_PER_CASE, type IAbuseReportRepository } from "@/server/repositories/abuse-report.repository";

interface Row extends NewAbuseReport {
  id: string;
  closedAt: Date | null;
  outcome: ReportOutcome | null;
  closedBy: string | null;
}

const keyOf = (target: ReportTarget) => `${target.type}:${target.id}`;

export class InMemoryAbuseReportRepository implements IAbuseReportRepository {
  readonly rows: Row[] = [];

  async add(report: NewAbuseReport): Promise<void> {
    this.rows.push({ ...report, id: uuidv7(), closedAt: null, outcome: null, closedBy: null });
  }

  async countOpen(): Promise<number> {
    return this.openCases().length;
  }

  async listOpen({ page, pageSize }: { page: number; pageSize: number }): Promise<Page<OpenReportCase>> {
    const cases = this.openCases();
    return {
      items: cases.slice((page - 1) * pageSize, page * pageSize),
      total: cases.length,
      page,
      pageSize,
    };
  }

  async close(
    target: ReportTarget,
    { outcome, closedBy, at }: { outcome: ReportOutcome; closedBy: string; at: Date },
  ): Promise<{ closed: number; label: string | null }> {
    const open = this.rows.filter((row) => row.closedAt === null && keyOf(row.target) === keyOf(target));
    for (const row of open) Object.assign(row, { closedAt: at, outcome, closedBy });
    return { closed: open.length, label: open[0]?.label ?? null };
  }

  private openCases(): OpenReportCase[] {
    const groups = Map.groupBy(this.rows, (row) => keyOf(row.target));
    return [...groups.values()]
      .flatMap((rows) => {
        const open = rows
          .filter((row) => row.closedAt === null)
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
        const newest = open[0];
        if (!newest) return [];
        return {
          target: newest.target,
          label: newest.label,
          open: open.length,
          closed: rows.length - open.length,
          latestAt: newest.createdAt,
          reasons: [...Map.groupBy(open, (row) => row.reason)]
            .map(([reason, named]) => ({ reason, count: named.length }))
            .sort((a, b) => b.count - a.count || a.reason.localeCompare(b.reason)),
          notes: open
            .flatMap(({ id, reason, details, createdAt }) =>
              details === null ? [] : [{ id, reason, details, createdAt }],
            )
            .slice(0, NOTES_PER_CASE),
        };
      })
      .sort((a, b) => b.open - a.open || b.latestAt.getTime() - a.latestAt.getTime());
  }
}
