import "server-only";
import { and, asc, eq, gt, isNull, lt, lte, or, sql } from "drizzle-orm";
import type { Database } from "@/server/db/client";
import { linkPreviews, links } from "@/server/db/schema";
import type { LinkPreview } from "@/server/domain/types";
import type { ILinkPreviewRepository, PreviewedLink } from "@/server/repositories/link-preview.repository";

export class DrizzleLinkPreviewRepository implements ILinkPreviewRepository {
  constructor(private readonly db: Database) {}

  async find(linkId: string): Promise<LinkPreview | null> {
    const [row] = await this.db.select().from(linkPreviews).where(eq(linkPreviews.linkId, linkId)).limit(1);
    return row ?? null;
  }

  async save(preview: LinkPreview): Promise<void> {
    const { linkId, ...rest } = preview;
    // Reading a page takes seconds; the link may have been removed for good in the meantime.
    const exists = await this.db.select({ id: links.id }).from(links).where(eq(links.id, linkId)).limit(1);
    if (exists.length === 0) return;
    await this.db
      .insert(linkPreviews)
      .values(preview)
      .onConflictDoUpdate({ target: linkPreviews.linkId, set: rest });
  }

  async listDue(now: Date, limit: number): Promise<PreviewedLink[]> {
    return this.db
      .select({
        id: links.id,
        destinationUrl: links.destinationUrl,
        passwordHash: links.passwordHash,
        previewPage: links.previewPage,
      })
      .from(linkPreviews)
      .innerJoin(links, eq(links.id, linkPreviews.linkId))
      .where(
        and(
          lte(linkPreviews.nextCheckAt, now),
          isNull(links.deletedAt),
          eq(links.isEnabled, true),
          isNull(links.passwordHash),
          or(isNull(links.expiresAt), gt(links.expiresAt, now)),
          or(isNull(links.maxClicks), lt(links.clickCount, links.maxClicks)),
          sql`coalesce(${links.previewPage}->>'warning', 'none') = 'none'`,
        ),
      )
      .orderBy(asc(linkPreviews.nextCheckAt))
      .limit(limit);
  }
}
