import { index, integer, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { links } from "./links";

/**
 * What the page behind a link says about itself: the title, text and picture chat apps show when the link is shared.
 * One row per link. It describes `url`, so a row for another address than the link's current one is simply out of date.
 */
export const linkPreviews = pgTable(
  "link_previews",
  {
    linkId: uuid("link_id")
      .primaryKey()
      .references(() => links.id, { onDelete: "cascade" }),
    /** The destination this was read from. */
    url: text("url").notNull(),
    title: text("title"),
    description: text("description"),
    /** Always `https://`, on the destination's side: the picture itself is never copied. */
    imageUrl: text("image_url"),
    imageWidth: integer("image_width"),
    imageHeight: integer("image_height"),
    /** Reads in a row that failed; they slow down the next attempt. */
    failures: integer("failures").notNull().default(0),
    checkedAt: timestamp("checked_at", { withTimezone: true }).notNull(),
    nextCheckAt: timestamp("next_check_at", { withTimezone: true }).notNull(),
  },
  (t) => [index("link_previews_next_check_idx").on(t.nextCheckAt)],
);
