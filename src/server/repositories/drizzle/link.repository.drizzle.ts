import "server-only";
import {
  and,
  arrayContains,
  asc,
  count,
  desc,
  eq,
  gt,
  ilike,
  inArray,
  isNotNull,
  isNull,
  lt,
  lte,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import type { Database } from "@/server/db/client";
import { clicks, linkHealth, links, media } from "@/server/db/schema";
import type {
  CreatorTotals,
  CursorPage,
  Link,
  LinkListQuery,
  LinkPatch,
  NewLink,
  Page,
  TimeseriesPoint,
  UserOverviewStats,
} from "@/server/domain/types";
import type {
  CodeHolder,
  ConsumedAccess,
  ILinkRepository,
  LinkCursorFilter,
} from "@/server/repositories/link.repository";
import { rethrowUniqueViolation } from "./pg-errors";

const DAY_MS = 24 * 60 * 60 * 1000;

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (match) => `\\${match}`);
}

export class DrizzleLinkRepository implements ILinkRepository {
  constructor(private readonly db: Database) {}

  async create(input: NewLink): Promise<Link> {
    try {
      const [row] = await this.db.insert(links).values(input).returning();
      if (!row) throw new Error("Insert returned no row");
      return row;
    } catch (error) {
      rethrowUniqueViolation(error);
    }
  }

  async findById(id: string): Promise<Link | null> {
    const [row] = await this.db
      .select()
      .from(links)
      .where(and(eq(links.id, id), isNull(links.deletedAt)))
      .limit(1);
    return row ?? null;
  }

  async findManyByIds(ids: readonly string[]): Promise<Link[]> {
    if (ids.length === 0) return [];
    return this.db
      .select()
      .from(links)
      .where(and(inArray(links.id, [...ids]), isNull(links.deletedAt)));
  }

  async findByCode(code: string): Promise<Link | null> {
    const [row] = await this.db
      .select()
      .from(links)
      .where(and(eq(links.code, code), isNull(links.deletedAt)))
      .limit(1);
    return row ?? null;
  }

  async findByStatsToken(token: string): Promise<Link | null> {
    const [row] = await this.db
      .select()
      .from(links)
      .where(and(eq(links.statsToken, token), isNull(links.deletedAt)))
      .limit(1);
    return row ?? null;
  }

  async findCodeHolders(codes: readonly string[]): Promise<CodeHolder[]> {
    if (codes.length === 0) return [];
    return this.db
      .select({
        code: links.code,
        userId: links.userId,
        workspaceId: links.workspaceId,
        destinationUrl: links.destinationUrl,
        deletedAt: links.deletedAt,
      })
      .from(links)
      .where(inArray(links.code, [...codes]));
  }

  async list(query: LinkListQuery): Promise<Page<Link>> {
    const conditions: (SQL | undefined)[] = [isNull(links.deletedAt)];
    if (query.workspaceId !== undefined) conditions.push(eq(links.workspaceId, query.workspaceId));
    if (query.createdBy !== undefined) conditions.push(eq(links.userId, query.createdBy));
    if (query.kind !== "any") conditions.push(eq(links.kind, query.kind ?? "link"));

    const search = query.search?.trim();
    if (search) {
      const pattern = `%${escapeLike(search)}%`;
      conditions.push(
        or(ilike(links.code, pattern), ilike(links.title, pattern), ilike(links.destinationUrl, pattern)),
      );
    }

    if (query.tag) conditions.push(arrayContains(links.tags, [query.tag]));
    if (query.folder === "none") conditions.push(isNull(links.folderId));
    else if (query.folder) conditions.push(eq(links.folderId, query.folder));
    if (query.health === "attention") {
      conditions.push(
        sql`exists (select 1 from ${linkHealth} where ${linkHealth.linkId} = ${links.id} and ${linkHealth.state} = 'flagged' and ${linkHealth.dismissedAt} is null)`,
      );
    }

    const limitReached = and(isNotNull(links.maxClicks), sql`${links.clickCount} >= ${links.maxClicks}`);
    const expired = and(isNotNull(links.expiresAt), lte(links.expiresAt, query.now));
    switch (query.status) {
      case "active":
        conditions.push(
          eq(links.isEnabled, true),
          or(isNull(links.expiresAt), gt(links.expiresAt, query.now)),
          or(isNull(links.maxClicks), sql`${links.clickCount} < ${links.maxClicks}`),
        );
        break;
      case "expired":
        conditions.push(or(expired, limitReached));
        break;
      case "disabled":
        conditions.push(eq(links.isEnabled, false));
        break;
      case "protected":
        conditions.push(isNotNull(links.passwordHash));
        break;
      default:
        break;
    }

    const where = and(...conditions);
    const orderBy = (() => {
      switch (query.sort) {
        case "created_asc":
          return [asc(links.createdAt), asc(links.id)];
        case "clicks_desc":
          return [desc(links.clickCount), desc(links.createdAt)];
        case "clicks_asc":
          return [asc(links.clickCount), desc(links.createdAt)];
        default:
          return [desc(links.createdAt), desc(links.id)];
      }
    })();

    const [items, totals] = await Promise.all([
      this.db
        .select()
        .from(links)
        .where(where)
        .orderBy(...orderBy)
        .limit(query.pageSize)
        .offset((query.page - 1) * query.pageSize),
      this.db.select({ total: count() }).from(links).where(where),
    ]);

    return { items, total: totals[0]?.total ?? 0, page: query.page, pageSize: query.pageSize };
  }

  async listTags(workspaceId: string | undefined): Promise<string[]> {
    const tag = sql<string>`unnest(${links.tags})`;
    const rows = await this.db
      .selectDistinct({ tag })
      .from(links)
      .where(
        and(
          isNull(links.deletedAt),
          workspaceId === undefined ? undefined : eq(links.workspaceId, workspaceId),
        ),
      )
      .orderBy(tag);
    return rows.map((row) => row.tag);
  }

  async listByCursor(
    workspaceId: string,
    cursor: string | null,
    limit: number,
    filter: LinkCursorFilter = {},
  ): Promise<CursorPage<Link>> {
    // uuidv7 ids are time-ordered, so the id doubles as a stable keyset cursor.
    const rows = await this.db
      .select()
      .from(links)
      .where(
        and(
          eq(links.workspaceId, workspaceId),
          eq(links.kind, "link"),
          isNull(links.deletedAt),
          cursor ? lt(links.id, cursor) : undefined,
          filter.tag ? arrayContains(links.tags, [filter.tag]) : undefined,
          filter.folder === "none"
            ? isNull(links.folderId)
            : filter.folder
              ? eq(links.folderId, filter.folder)
              : undefined,
        ),
      )
      .orderBy(desc(links.id))
      .limit(limit + 1);
    const hasMore = rows.length > limit;
    const items = hasMore ? rows.slice(0, limit) : rows;
    return { items, nextCursor: hasMore ? (items.at(-1)?.id ?? null) : null };
  }

  async moveToWorkspace(
    ids: readonly string[],
    fromWorkspaceId: string,
    toWorkspaceId: string,
  ): Promise<number> {
    if (ids.length === 0) return 0;
    return this.db.transaction(async (tx) => {
      const rows = await tx
        .update(links)
        // Folders and domains belong to a workspace: a moved link leaves both behind.
        .set({ workspaceId: toWorkspaceId, folderId: null, domainId: null })
        .where(
          and(
            inArray(links.id, [...ids]),
            eq(links.workspaceId, fromWorkspaceId),
            eq(links.kind, "link"),
            isNull(links.deletedAt),
          ),
        )
        .returning({ preview: links.previewMediaId, logo: links.qrLogoMediaId });
      const pictures = rows.flatMap((row) => [row.preview, row.logo].filter((id) => id !== null));
      if (pictures.length > 0) {
        await tx.update(media).set({ workspaceId: toWorkspaceId }).where(inArray(media.id, pictures));
      }
      return rows.length;
    });
  }

  async setFolder(ids: readonly string[], folderId: string | null): Promise<number> {
    if (ids.length === 0) return 0;
    const rows = await this.db
      .update(links)
      .set({ folderId })
      .where(and(inArray(links.id, [...ids]), isNull(links.deletedAt)))
      .returning({ id: links.id });
    return rows.length;
  }

  async listAllByUser(userId: string): Promise<Link[]> {
    return this.db
      .select()
      .from(links)
      .where(and(eq(links.userId, userId), isNull(links.deletedAt)))
      .orderBy(desc(links.createdAt));
  }

  async update(id: string, patch: LinkPatch): Promise<Link | null> {
    if (Object.keys(patch).length === 0) return this.findById(id);
    const [row] = await this.db
      .update(links)
      .set({ ...patch, updatedAt: new Date() })
      .where(and(eq(links.id, id), isNull(links.deletedAt)))
      .returning();
    return row ?? null;
  }

  async softDelete(ids: readonly string[], at: Date): Promise<number> {
    if (ids.length === 0) return 0;
    const rows = await this.db
      .update(links)
      .set({ deletedAt: at, isEnabled: false, claimTokenHash: null })
      .where(and(inArray(links.id, [...ids]), isNull(links.deletedAt)))
      .returning({ id: links.id });
    return rows.length;
  }

  async setEnabled(ids: readonly string[], enabled: boolean): Promise<number> {
    if (ids.length === 0) return 0;
    const rows = await this.db
      .update(links)
      .set({ isEnabled: enabled, updatedAt: new Date() })
      .where(and(inArray(links.id, [...ids]), isNull(links.deletedAt)))
      .returning({ id: links.id });
    return rows.length;
  }

  async consumeAccess(id: string): Promise<ConsumedAccess | null> {
    // Single atomic statement: the row lock taken by UPDATE serialises
    // concurrent consumers, so the limit can never be exceeded.
    const [row] = await this.db
      .update(links)
      .set({ clickCount: sql`${links.clickCount} + 1` })
      .where(
        and(
          eq(links.id, id),
          isNull(links.deletedAt),
          or(isNull(links.maxClicks), sql`${links.clickCount} < ${links.maxClicks}`),
        ),
      )
      .returning({ destinationUrl: links.destinationUrl, clickCount: links.clickCount });
    return row ?? null;
  }

  async listExpiredBetween(
    workspaceId: string,
    after: Date,
    upTo: Date,
    limit: number,
    afterId?: string,
  ): Promise<Link[]> {
    return this.db
      .select()
      .from(links)
      .where(
        and(
          eq(links.workspaceId, workspaceId),
          isNull(links.deletedAt),
          eq(links.isEnabled, true),
          afterId === undefined
            ? gt(links.expiresAt, after)
            : or(gt(links.expiresAt, after), and(eq(links.expiresAt, after), gt(links.id, afterId))),
          lte(links.expiresAt, upTo),
        ),
      )
      .orderBy(asc(links.expiresAt), asc(links.id))
      .limit(limit);
  }

  async findByClaimTokenHashes(hashes: readonly string[]): Promise<Link[]> {
    if (hashes.length === 0) return [];
    return this.db
      .select()
      .from(links)
      .where(
        and(inArray(links.claimTokenHash, [...hashes]), isNull(links.workspaceId), isNull(links.deletedAt)),
      );
  }

  async claim(ids: readonly string[], userId: string, workspaceId: string): Promise<number> {
    if (ids.length === 0) return 0;
    const rows = await this.db
      .update(links)
      .set({ userId, workspaceId, claimTokenHash: null, updatedAt: new Date() })
      .where(and(inArray(links.id, [...ids]), isNull(links.workspaceId), isNull(links.deletedAt)))
      .returning({ id: links.id });
    return rows.length;
  }

  async overview(workspaceId: string | undefined, now: Date): Promise<UserOverviewStats> {
    const owner = workspaceId === undefined ? undefined : eq(links.workspaceId, workspaceId);
    const since7 = new Date(now.getTime() - 7 * DAY_MS);
    const since30 = new Date(now.getTime() - 29 * DAY_MS);
    const humanClicks = (since: Date) =>
      and(
        owner,
        isNull(links.deletedAt),
        eq(clicks.isBot, false),
        sql`${clicks.occurredAt} >= ${since.toISOString()}::timestamptz`,
      );

    const [linkTotals, c7, c30, topLinks, daily] = await Promise.all([
      this.db
        .select({ total: count() })
        .from(links)
        .where(and(owner, eq(links.kind, "link"), isNull(links.deletedAt))),
      this.db
        .select({ total: count() })
        .from(clicks)
        .innerJoin(links, eq(clicks.linkId, links.id))
        .where(humanClicks(since7)),
      this.db
        .select({ total: count() })
        .from(clicks)
        .innerJoin(links, eq(clicks.linkId, links.id))
        .where(humanClicks(since30)),
      this.db
        .select({ id: links.id, code: links.code, title: links.title, clicks: sql<number>`count(*)::int` })
        .from(clicks)
        .innerJoin(links, eq(clicks.linkId, links.id))
        .where(humanClicks(since30))
        .groupBy(links.id, links.code, links.title)
        .orderBy(sql`count(*) desc`)
        .limit(5),
      this.db.execute<{ bucket: Date | string; clicks: number }>(sql`
        with series as (
          select generate_series(
            date_trunc('day', ${since30.toISOString()}::timestamptz at time zone 'UTC'),
            date_trunc('day', ${now.toISOString()}::timestamptz at time zone 'UTC'),
            interval '1 day'
          ) at time zone 'UTC' as bucket
        ), counts as (
          select date_trunc('day', ${clicks.occurredAt} at time zone 'UTC') at time zone 'UTC' as bucket,
                 count(*)::int as clicks
          from ${clicks}
          inner join ${links} on ${clicks.linkId} = ${links.id}
          where ${humanClicks(since30)}
          group by 1
        )
        select s.bucket, coalesce(c.clicks, 0)::int as clicks
        from series s left join counts c on c.bucket = s.bucket
        order by s.bucket
      `),
    ]);

    return {
      totalLinks: linkTotals[0]?.total ?? 0,
      clicks7d: c7[0]?.total ?? 0,
      clicks30d: c30[0]?.total ?? 0,
      topLinks,
      daily: [...daily].map((row): TimeseriesPoint => ({
        bucket: new Date(row.bucket),
        clicks: Number(row.clicks),
      })),
    };
  }

  async totalsByCreator(userId: string): Promise<CreatorTotals> {
    const [row] = await this.db
      .select({ links: count(), clicks: sql<string>`coalesce(sum(${links.clickCount}), 0)::bigint` })
      .from(links)
      .where(and(eq(links.userId, userId), isNull(links.deletedAt)));
    return { links: row?.links ?? 0, clicks: Number(row?.clicks ?? 0) };
  }

  async count(): Promise<number> {
    const [row] = await this.db.select({ total: count() }).from(links).where(isNull(links.deletedAt));
    return row?.total ?? 0;
  }
}
