import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  bigint,
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { v7 as uuidv7 } from "uuid";
import type { SocialLink } from "@/lib/bio";
import type { BioBlockContent, BioBlockKind, BioLayout } from "@/lib/bio-blocks";
import type { BioStyle } from "@/lib/bio-style";
import type { PaletteKey } from "@/lib/palettes";
import { user } from "./auth";
import { links } from "./links";
import { media } from "./media";

/** One link-in-bio page per user, served at `/@handle`. */
export const bioProfiles = pgTable(
  "bio_profiles",
  {
    userId: text("user_id")
      .primaryKey()
      .references(() => user.id, { onDelete: "cascade" }),
    /** Lowercase; uniqueness is case-insensitive because it is always stored lowercase. */
    handle: text("handle").notNull(),
    displayName: text("display_name"),
    bio: text("bio"),
    /** A picture somewhere else on the web. An uploaded one (`avatar_media_id`) wins. */
    avatarUrl: text("avatar_url"),
    avatarMediaId: uuid("avatar_media_id").references(() => media.id, { onDelete: "set null" }),
    backgroundMediaId: uuid("background_media_id").references(() => media.id, { onDelete: "set null" }),
    theme: text("theme").$type<PaletteKey>().notNull().default("paper"),
    /** Own colours, shapes, font and layout; `null` is the look every page started with. */
    style: jsonb("style").$type<BioStyle>(),
    socials: jsonb("socials")
      .$type<SocialLink[]>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    showBadge: boolean("show_badge").notNull().default(true),
    isPublished: boolean("is_published").notNull().default(false),
    /** For search engines and shared previews; `null` uses the name and the bio. */
    seoTitle: text("seo_title"),
    seoDescription: text("seo_description"),
    noindex: boolean("noindex").notNull().default(false),
    /** While set, and while its link works, visitors go straight to this link block. */
    redirectBlockId: uuid("redirect_block_id").references((): AnyPgColumn => bioButtons.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [uniqueIndex("bio_profiles_handle_unique").on(t.handle)],
);

/**
 * An ordered block on a bio page (the table keeps its first name: it started with buttons only). Blocks of kind `link`
 * own a hidden `links` row (kind `bio_button`); the others have none.
 */
export const bioButtons = pgTable(
  "bio_buttons",
  {
    id: uuid("id")
      .primaryKey()
      .$defaultFn(() => uuidv7()),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    kind: text("kind").$type<BioBlockKind>().notNull().default("link"),
    linkId: uuid("link_id").references(() => links.id, { onDelete: "cascade" }),
    /** The text of a link, heading or contact button; an optional title for the other kinds. */
    label: text("label").notNull(),
    content: jsonb("content").$type<BioBlockContent>(),
    layout: text("layout").$type<BioLayout>().notNull().default("classic"),
    highlight: boolean("highlight").notNull().default(false),
    thumbnailMediaId: uuid("thumbnail_media_id").references(() => media.id, { onDelete: "set null" }),
    startsAt: timestamp("starts_at", { withTimezone: true }),
    endsAt: timestamp("ends_at", { withTimezone: true }),
    position: integer("position").notNull(),
    isVisible: boolean("is_visible").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("bio_buttons_link_unique").on(t.linkId),
    index("bio_buttons_user_position_idx").on(t.userId, t.position),
    index("bio_buttons_thumbnail_idx")
      .on(t.thumbnailMediaId)
      .where(sql`${t.thumbnailMediaId} is not null`),
    check("bio_buttons_link_check", sql`(${t.kind} = 'link') = (${t.linkId} is not null)`),
  ],
);

/** One visit to a bio page. Bots are never recorded. Goes with the page. */
export const bioViews = pgTable(
  "bio_views",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    userId: text("user_id")
      .notNull()
      .references(() => bioProfiles.userId, { onDelete: "cascade" }),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull().defaultNow(),
    /** sha256(ip + userAgent + dailySalt), like clicks. Raw IPs are never stored. */
    visitorHash: text("visitor_hash").notNull(),
    country: text("country"),
    referrerHost: text("referrer_host"),
    deviceType: text("device_type").notNull().default("other"),
  },
  (t) => [
    index("bio_views_user_occurred_idx").on(t.userId, t.occurredAt),
    // Views arrive in time order, so this stays tiny and makes the retention delete cheap.
    index("bio_views_occurred_brin").using("brin", t.occurredAt),
  ],
);

/** An email address someone left on a bio page. Not confirmed: the site sends it nothing. Goes with the page. */
export const bioSubscribers = pgTable(
  "bio_subscribers",
  {
    id: uuid("id")
      .primaryKey()
      .$defaultFn(() => uuidv7()),
    userId: text("user_id")
      .notNull()
      .references(() => bioProfiles.userId, { onDelete: "cascade" }),
    /** Lowercase, so one person cannot be on a list twice. */
    email: text("email").notNull(),
    /** Word for word what they agreed to. */
    consentText: text("consent_text").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("bio_subscribers_user_email_unique").on(t.userId, t.email),
    index("bio_subscribers_user_created_idx").on(t.userId, t.createdAt),
  ],
);
