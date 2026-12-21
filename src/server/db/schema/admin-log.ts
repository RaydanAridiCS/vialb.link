import { index, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { v7 as uuidv7 } from "uuid";
import type { AdminActionDetails, AdminActionKind, AdminTargetType } from "@/server/domain/types";
import { user } from "./auth";

/**
 * What administrators did, not what users did: bans, role changes, settings, jobs run by hand and changes to other
 * people's links. A user target is kept as a bare id (no name or email copy), so a deleted account leaves nothing
 * personal behind; links keep their short code, which is not personal.
 */
export const adminActions = pgTable(
  "admin_actions",
  {
    id: uuid("id")
      .primaryKey()
      .$defaultFn(() => uuidv7()),
    /** The administrator. Null once that account is deleted. */
    actorId: text("actor_id").references(() => user.id, { onDelete: "set null" }),
    action: text("action").$type<AdminActionKind>().notNull(),
    targetType: text("target_type").$type<AdminTargetType>().notNull(),
    targetId: text("target_id"),
    /** A short code for links, a job name for jobs; never a person's name or email. */
    targetLabel: text("target_label"),
    details: jsonb("details").$type<AdminActionDetails>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("admin_actions_created_idx").on(t.createdAt),
    index("admin_actions_target_idx").on(t.targetType, t.targetId),
  ],
);
