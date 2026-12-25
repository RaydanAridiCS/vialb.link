import type {
  NewAbuseReport,
  OpenReportCase,
  Page,
  ReportOutcome,
  ReportTarget,
} from "@/server/domain/types";

/** How many of the notes people wrote come along with a case. */
export const NOTES_PER_CASE = 10;

export interface IAbuseReportRepository {
  add(report: NewAbuseReport): Promise<void>;
  /** Links and pages with at least one open report. */
  countOpen(): Promise<number>;
  /** One entry per reported link or page, the most reported first, then the newest. */
  listOpen(query: { page: number; pageSize: number }): Promise<Page<OpenReportCase>>;
  /** Closes everything open about one thing. `label` is `null` when nothing was open. */
  close(
    target: ReportTarget,
    decision: { outcome: ReportOutcome; closedBy: string; at: Date },
  ): Promise<{ closed: number; label: string | null }>;
}
