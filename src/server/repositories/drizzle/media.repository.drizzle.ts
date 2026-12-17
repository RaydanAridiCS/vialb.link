import "server-only";
import { and, eq, getTableColumns, isNull, lt, notExists, or, sql } from "drizzle-orm";
import type { Database } from "@/server/db/client";
import { bioButtons, bioProfiles, links, media } from "@/server/db/schema";
import type { Media, NewMedia } from "@/server/domain/types";
import type { IMediaRepository } from "@/server/repositories/media.repository";

const { data: _data, ...metaColumns } = getTableColumns(media);

export class DrizzleMediaRepository implements IMediaRepository {
  constructor(private readonly db: Database) {}

  async create({ data, ...input }: NewMedia): Promise<Media> {
    const [row] = await this.db
      .insert(media)
      .values({ ...input, data: Buffer.from(data) })
      .returning(metaColumns);
    if (!row) throw new Error("Media insert returned no row");
    return row;
  }

  async findById(id: string): Promise<Media | null> {
    const [row] = await this.db.select(metaColumns).from(media).where(eq(media.id, id)).limit(1);
    return row ?? null;
  }

  async readContent(id: string): Promise<Uint8Array | null> {
    const [row] = await this.db.select({ data: media.data }).from(media).where(eq(media.id, id)).limit(1);
    return row ? new Uint8Array(row.data) : null;
  }

  async usage(workspaceId: string): Promise<{ workspace: number; instance: number }> {
    const [row] = await this.db
      .select({
        workspace: sql<string>`coalesce(sum(${media.byteSize}) filter (where ${media.workspaceId} = ${workspaceId}), 0)`,
        instance: sql<string>`coalesce(sum(${media.byteSize}), 0)`,
      })
      .from(media);
    return { workspace: Number(row?.workspace ?? 0), instance: Number(row?.instance ?? 0) };
  }

  async deleteUnused(before: Date): Promise<number> {
    // Deleted links keep their row (the code stays reserved) but no longer need their picture.
    const usedByLink = this.db
      .select({ one: sql`1` })
      .from(links)
      .where(
        and(
          or(eq(links.previewMediaId, media.id), eq(links.qrLogoMediaId, media.id)),
          isNull(links.deletedAt),
        ),
      );
    const usedByBlock = this.db
      .select({ one: sql`1` })
      .from(bioButtons)
      .where(eq(bioButtons.thumbnailMediaId, media.id));
    const usedByPage = this.db
      .select({ one: sql`1` })
      .from(bioProfiles)
      .where(or(eq(bioProfiles.avatarMediaId, media.id), eq(bioProfiles.backgroundMediaId, media.id)));
    const removed = await this.db
      .delete(media)
      .where(
        and(
          lt(media.createdAt, before),
          notExists(usedByLink),
          notExists(usedByBlock),
          notExists(usedByPage),
        ),
      )
      .returning({ id: media.id });
    return removed.length;
  }
}
