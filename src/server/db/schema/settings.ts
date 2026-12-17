import { boolean, date, integer, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import type { InstanceBranding } from "@/lib/branding";
import { v7 as uuidv7 } from "uuid";
import { user } from "./auth";
import { workspaces } from "./workspaces";

/**
 * Single-row table (id = 1). NULL columns mean "use the environment default",
 * so env vars stay the source of defaults and the admin UI only stores
 * explicit overrides.
 */
export const instanceSettings = pgTable("instance_settings", {
  id: integer("id").primaryKey().default(1),
  allowAnonymousLinks: boolean("allow_anonymous_links"),
  allowSignups: boolean("allow_signups"),
  anonLinkTtlHours: integer("anon_link_ttl_hours"),
  blockedDomains: text("blocked_domains").array(),
  /** Bio page names and short codes nobody may take, on top of the built-in list (server/lib/protected-names.ts). */
  blockedNames: text("blocked_names").array(),
  /** Names that list protects, but that may be taken here. */
  allowedNames: text("allowed_names").array(),
  pixelsEnabled: boolean("pixels_enabled"),
  healthMonitorEnabled: boolean("health_monitor_enabled"),
  weeklyReportEnabled: boolean("weekly_report_enabled"),
  /** 0 = Sunday … 6 = Saturday, UTC. */
  reportSendDay: integer("report_send_day"),
  reportSendHourUtc: integer("report_send_hour_utc"),
  /** Days to keep individual clicks; 0 = forever. `null` = use the environment default. */
  clickRetentionDays: integer("click_retention_days"),
  /** Administrators must have two-factor authentication to use the admin area. */
  requireAdmin2fa: boolean("require_admin_2fa"),
  /** Look of the 404 and "gone" pages; `null` = the default look. */
  branding: jsonb("branding").$type<InstanceBranding>(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

/** One random salt per UTC day for visitor hashing; old rows can be pruned. */
export const dailySalts = pgTable("daily_salts", {
  day: date("day", { mode: "string" }).primaryKey(),
  salt: text("salt").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const apiKeys = pgTable("api_keys", {
  id: uuid("id")
    .primaryKey()
    .$defaultFn(() => uuidv7()),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  /** The workspace the key acts in (with the owner's role there). */
  workspaceId: uuid("workspace_id")
    .notNull()
    .references(() => workspaces.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  /** First characters of the key, shown in the UI and used for lookup. */
  prefix: text("prefix").notNull().unique(),
  /** sha256 of the full key (keys are 256-bit random, so a fast hash is fine). */
  hash: text("hash").notNull(),
  lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
});
