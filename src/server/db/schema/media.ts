import { customType, index, integer, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { v7 as uuidv7 } from "uuid";
import type { MediaPurpose } from "@/lib/media";
import { user } from "./auth";
import { workspaces } from "./workspaces";

const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType: () => "bytea",
});

/**
 * Uploaded pictures, already re-encoded to small WebP files. They belong to a workspace, because links outlive
 * the person who made them. Other tables point here with foreign keys (`on delete set null`), never with ids
 * inside JSON. Select `data` only when serving one picture.
 */
export const media = pgTable(
  "media",
  {
    id: uuid("id")
      .primaryKey()
      .$defaultFn(() => uuidv7()),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    purpose: text("purpose").$type<MediaPurpose>().notNull(),
    contentType: text("content_type").notNull(),
    width: integer("width").notNull(),
    height: integer("height").notNull(),
    byteSize: integer("byte_size").notNull(),
    /** sha256 of `data`, used as the ETag. */
    contentHash: text("content_hash").notNull(),
    data: bytea("data").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("media_workspace_idx").on(t.workspaceId)],
);
