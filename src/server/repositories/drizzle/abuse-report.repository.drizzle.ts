import "server-only";
import { and, asc, count, desc, eq, inArray, isNotNull, isNull, or, sql, type SQL } from "drizzle-orm";
import type { Database } from "@/server/db/client";
import { abuseReports } from "@/server/db/schema";
import type {
  NewAbuseReport,
  OpenReportCase,
  Page,
  ReportNote,
  ReportOutcome,
  ReportTarget,
} from "@/server/domain/types";
import { NOTES_PER_CASE, type IAbuseReportRepository } from "@/server/repositories/abuse-report.repository";

type TargetColumns = { linkId: string | null; bioUserId: string | null };

const isOpen = isNull(abuseReports.closedAt);
const openCount = sql<number>`count(*) filter (where ${isOpen})`.mapWith(Number);
const latestOpen = sql<Date>`max(${abuseReports.createdAt}) filter (where ${isOpen})`.mapWith(
  abuseReports.createdAt,
);

/** The table's check constraint makes sure one of the two is set. */
function targetOf(row: TargetColumns): ReportTarget {
  return row.linkId !== null
    ? { type: "link", id: row.linkId }
    : { type: "bio_page", id: row.bioUserId as string };
}

const keyOf = (row: TargetColumns) => row.linkId ?? (row.bioUserId as string);

function about(target: ReportTarget): SQL {
  return target.type === "link" ? eq(abuseReports.linkId, target.id) : eq(abuseReports.bioUserId, target.id);
}

export class DrizzleAbuseReportRepository implements IAbuseReportRepository {
  constructor(private readonly db: Database) {}

  async add({ target, ...report }: NewAbuseReport): Promise<void> {
    await this.db.insert(abuseReports).values({
      ...report,
      linkId: target.type === "link" ? target.id : null,
      bioUserId: target.type === "bio_page" ? target.id : null,
    });
  }

  async countOpen(): Promise<number> {
    const [row] = await this.db
      .select({
        total:
          sql<number>`count(distinct coalesce(${abuseReports.linkId}::text, ${abuseReports.bioUserId}))`.mapWith(
            Number,
          ),
      })
      .from(abuseReports)
      .where(isOpen);
    return row?.total ?? 0;
  }

  async listOpen({ page, pageSize }: { page: number; pageSize: number }): Promise<Page<OpenReportCase>> {
    const target = { linkId: abuseReports.linkId, bioUserId: abuseReports.bioUserId };
    const [rows, total] = await Promise.all([
      this.db
        .select({
          ...target,
          label: sql<string>`max(${abuseReports.label})`,
          open: openCount,
          all: count(),
          latestAt: latestOpen,
        })
        .from(abuseReports)
        .groupBy(abuseReports.linkId, abuseReports.bioUserId)
        .having(sql`${openCount} > 0`)
        .orderBy(desc(openCount), desc(latestOpen), asc(abuseReports.linkId), asc(abuseReports.bioUserId))
        .limit(pageSize)
        .offset((page - 1) * pageSize),
      this.countOpen(),
    ]);
    if (rows.length === 0) return { items: [], total, page, pageSize };

    const these = and(isOpen, or(...rows.map((row) => about(targetOf(row)))));
    const [reasons, notes] = await Promise.all([
      this.db
        .select({ ...target, reason: abuseReports.reason, count: count() })
        .from(abuseReports)
        .where(these)
        .groupBy(abuseReports.linkId, abuseReports.bioUserId, abuseReports.reason)
        .orderBy(desc(count()), asc(abuseReports.reason)),
      this.notesOf(these),
    ]);
    return {
      items: rows.map((row) => ({
        target: targetOf(row),
        label: row.label,
        open: row.open,
        closed: row.all - row.open,
        latestAt: row.latestAt,
        reasons: reasons
          .filter((r) => keyOf(r) === keyOf(row))
          .map(({ reason, count: named }) => ({ reason, count: named })),
        notes: notes.get(keyOf(row)) ?? [],
      })),
      total,
      page,
      pageSize,
    };
  }

  /** The newest notes of each case, so one that many people wrote about does not crowd out the others. */
  private async notesOf(where: SQL | undefined): Promise<Map<string, ReportNote[]>> {
    const ranked = this.db
      .select({
        id: abuseReports.id,
        rank: sql<number>`row_number() over (partition by ${abuseReports.linkId}, ${abuseReports.bioUserId} order by ${abuseReports.createdAt} desc, ${abuseReports.id} desc)`.as(
          "rank",
        ),
      })
      .from(abuseReports)
      .where(and(where, isNotNull(abuseReports.details)))
      .as("ranked");
    const rows = await this.db
      .select({
        id: abuseReports.id,
        linkId: abuseReports.linkId,
        bioUserId: abuseReports.bioUserId,
        reason: abuseReports.reason,
        details: abuseReports.details,
        createdAt: abuseReports.createdAt,
      })
      .from(abuseReports)
      .where(
        inArray(
          abuseReports.id,
          this.db
            .select({ id: ranked.id })
            .from(ranked)
            .where(sql`${ranked.rank} <= ${NOTES_PER_CASE}`),
        ),
      )
      .orderBy(desc(abuseReports.createdAt), desc(abuseReports.id));
    const notes = new Map<string, ReportNote[]>();
    for (const row of rows) {
      const note = { id: row.id, reason: row.reason, details: row.details ?? "", createdAt: row.createdAt };
      notes.set(keyOf(row), [...(notes.get(keyOf(row)) ?? []), note]);
    }
    return notes;
  }

  async close(
    target: ReportTarget,
    { outcome, closedBy, at }: { outcome: ReportOutcome; closedBy: string; at: Date },
  ): Promise<{ closed: number; label: string | null }> {
    const rows = await this.db
      .update(abuseReports)
      .set({ closedAt: at, outcome, closedBy })
      .where(and(isOpen, about(target)))
      .returning({ label: abuseReports.label });
    return { closed: rows.length, label: rows[0]?.label ?? null };
  }
}
