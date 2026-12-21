import { sql } from "drizzle-orm";
import { index, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { v7 as uuidv7 } from "uuid";
import { user } from "./auth";
import { workspaces } from "./workspaces";

/**
 * A workspace's own domain for short links (`go.example.com/sale`). Anyone may add a name, but it only works
 * once a TXT record proves the workspace controls it, and a verified name belongs to one workspace only: a name
 * added by someone who does not own it can therefore never block the real owner. Deleting a domain keeps its
 * links; they fall back to this site's address, where every code also answers.
 */
export const domains = pgTable(
  "domains",
  {
    id: uuid("id")
      .primaryKey()
      .$defaultFn(() => uuidv7()),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    /** Lowercase ASCII (punycode), no port, no trailing dot. */
    hostname: text("hostname").notNull(),
    verificationToken: text("verification_token").notNull(),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    lastCheckedAt: timestamp("last_checked_at", { withTimezone: true }),
    rootRedirectUrl: text("root_redirect_url"),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("domains_workspace_hostname_unique").on(t.workspaceId, t.hostname),
    uniqueIndex("domains_verified_hostname_unique")
      .on(t.hostname)
      .where(sql`${t.verifiedAt} is not null`),
    index("domains_hostname_idx").on(t.hostname),
  ],
);
