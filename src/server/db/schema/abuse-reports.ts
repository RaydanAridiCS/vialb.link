import { sql } from "drizzle-orm";
import { check, index, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { v7 as uuidv7 } from "uuid";
import type { ReportReason } from "@/lib/abuse-reports";
import type { ReportOutcome } from "@/server/domain/types";
import { user } from "./auth";
import { links } from "./links";

/**
 * What visitors reported about a short link or a bio page. Nothing about the person who reported it is kept: no
 * account, no address, no browser. Each row is about exactly one thing.
 */
export const abuseReports = pgTable(
  "abuse_reports",
  {
    id: uuid("id")
      .primaryKey()
      .$defaultFn(() => uuidv7()),
    linkId: uuid("link_id").references(() => links.id, { onDelete: "cascade" }),
    /** The owner of the reported bio page. Not the page itself: deleting and remaking it must not lose reports. */
    bioUserId: text("bio_user_id").references(() => user.id, { onDelete: "cascade" }),
    /** The short code or handle when it was reported, for when it is gone. */
    label: text("label").notNull(),
    reason: text("reason").$type<ReportReason>().notNull(),
    details: text("details"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    /** Null while an administrator has not decided. */
    closedAt: timestamp("closed_at", { withTimezone: true }),
    outcome: text("outcome").$type<ReportOutcome>(),
    closedBy: text("closed_by").references(() => user.id, { onDelete: "set null" }),
  },
  (t) => [
    index("abuse_reports_link_idx").on(t.linkId),
    index("abuse_reports_bio_user_idx").on(t.bioUserId),
    check("abuse_reports_one_target", sql`num_nonnulls(${t.linkId}, ${t.bioUserId}) = 1`),
  ],
);
