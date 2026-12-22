import { v7 as uuidv7 } from "uuid";
import type {
  CreatorTotals,
  CursorPage,
  Link,
  LinkListQuery,
  LinkPatch,
  NewLink,
  Page,
  UserOverviewStats,
} from "@/server/domain/types";
import { UniqueViolationError } from "@/server/errors";
import type {
  CodeHolder,
  ConsumedAccess,
  ILinkRepository,
  LinkCursorFilter,
} from "@/server/repositories/link.repository";

/** In-memory fake for unit tests. Mirrors the Drizzle semantics, not its performance. */
export class InMemoryLinkRepository implements ILinkRepository {
  readonly rows = new Map<string, Link>();
  /** Links the health monitor currently flags; kept in sync by the in-memory health repository. */
  readonly attentionIds = new Set<string>();

  constructor(private readonly now: () => Date = () => new Date()) {}

  async create(input: NewLink): Promise<Link> {
    for (const row of this.rows.values()) {
      if (row.code === input.code) throw new UniqueViolationError("links_code_unique");
    }
    const at = input.createdAt ?? this.now();
    const link: Link = {
      id: uuidv7(),
      kind: input.kind ?? "link",
      code: input.code,
      destinationUrl: input.destinationUrl,
      userId: input.userId ?? null,
      workspaceId: input.workspaceId ?? null,
      title: input.title ?? null,
      folderId: input.folderId ?? null,
      domainId: input.domainId ?? null,
      tags: input.tags ?? [],
      routingRules: input.routingRules ?? [],
      cardDesign: input.cardDesign ?? null,
      pixels: input.pixels ?? null,
      passwordHash: input.passwordHash ?? null,
      expiresAt: input.expiresAt ?? null,
      maxClicks: input.maxClicks ?? null,
      clickCount: input.clickCount ?? 0,
      isEnabled: input.isEnabled ?? true,
      deletedAt: null,
      ogTitle: input.ogTitle ?? null,
      ogDescription: input.ogDescription ?? null,
      ogImageUrl: input.ogImageUrl ?? null,
      qrFgColor: input.qrFgColor ?? "#000000",
      qrBgColor: input.qrBgColor ?? "#FFFFFF",
      qrEcc: input.qrEcc ?? "M",
      qrFrame: input.qrFrame ?? "none",
      qrFrameText: input.qrFrameText ?? null,
      qrShape: input.qrShape ?? "square",
      qrLogoMediaId: input.qrLogoMediaId ?? null,
      createdIpHash: input.createdIpHash ?? null,
      claimTokenHash: input.claimTokenHash ?? null,
      statsToken: input.statsToken ?? null,
      conversionsEnabled: input.conversionsEnabled ?? false,
      previewInterstitial: input.previewInterstitial ?? false,
      previewPage: input.previewPage ?? null,
      previewMediaId: input.previewMediaId ?? null,
      createdAt: at,
      updatedAt: at,
    };
    this.rows.set(link.id, link);
    return { ...link };
  }

  async findById(id: string): Promise<Link | null> {
    const row = this.rows.get(id);
    return row && !row.deletedAt ? { ...row } : null;
  }

  async findManyByIds(ids: readonly string[]): Promise<Link[]> {
    const wanted = new Set(ids);
    return [...this.rows.values()].filter((l) => wanted.has(l.id) && !l.deletedAt).map((l) => ({ ...l }));
  }

  async findByCode(code: string): Promise<Link | null> {
    for (const row of this.rows.values()) {
      if (row.code === code && !row.deletedAt) return { ...row };
    }
    return null;
  }

  async findByStatsToken(token: string): Promise<Link | null> {
    for (const row of this.rows.values()) {
      if (row.statsToken === token && !row.deletedAt) return { ...row };
    }
    return null;
  }

  async findCodeHolders(codes: readonly string[]): Promise<CodeHolder[]> {
    const wanted = new Set(codes);
    return [...this.rows.values()]
      .filter((row) => wanted.has(row.code))
      .map(({ code, userId, workspaceId, destinationUrl, deletedAt }) => ({
        code,
        userId,
        workspaceId,
        destinationUrl,
        deletedAt,
      }));
  }

  async list(query: LinkListQuery): Promise<Page<Link>> {
    const search = query.search?.trim().toLowerCase();
    const now = query.now.getTime();
    const isExpired = (l: Link) =>
      (l.expiresAt !== null && l.expiresAt.getTime() <= now) ||
      (l.maxClicks !== null && l.clickCount >= l.maxClicks);

    let items = [...this.rows.values()].filter((l) => !l.deletedAt);
    if (query.workspaceId !== undefined) items = items.filter((l) => l.workspaceId === query.workspaceId);
    if (query.createdBy !== undefined) items = items.filter((l) => l.userId === query.createdBy);
    if (query.kind !== "any") items = items.filter((l) => l.kind === (query.kind ?? "link"));
    if (search) {
      items = items.filter((l) =>
        [l.code, l.title ?? "", l.destinationUrl].some((v) => v.toLowerCase().includes(search)),
      );
    }
    const { tag } = query;
    if (tag) items = items.filter((l) => l.tags.includes(tag));
    if (query.folder === "none") items = items.filter((l) => l.folderId === null);
    else if (query.folder) items = items.filter((l) => l.folderId === query.folder);
    if (query.health === "attention") items = items.filter((l) => this.attentionIds.has(l.id));
    switch (query.status) {
      case "active":
        items = items.filter((l) => l.isEnabled && !isExpired(l));
        break;
      case "expired":
        items = items.filter(isExpired);
        break;
      case "disabled":
        items = items.filter((l) => !l.isEnabled);
        break;
      case "protected":
        items = items.filter((l) => l.passwordHash !== null);
        break;
      default:
        break;
    }
    const byCreated = (a: Link, b: Link) => a.createdAt.getTime() - b.createdAt.getTime();
    switch (query.sort) {
      case "created_asc":
        items.sort(byCreated);
        break;
      case "clicks_desc":
        items.sort((a, b) => b.clickCount - a.clickCount || byCreated(b, a));
        break;
      case "clicks_asc":
        items.sort((a, b) => a.clickCount - b.clickCount || byCreated(b, a));
        break;
      default:
        items.sort((a, b) => byCreated(b, a));
    }
    const start = (query.page - 1) * query.pageSize;
    return {
      items: items.slice(start, start + query.pageSize).map((l) => ({ ...l })),
      total: items.length,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  async listTags(workspaceId: string | undefined): Promise<string[]> {
    const tags = new Set<string>();
    for (const link of this.rows.values()) {
      if (link.deletedAt || (workspaceId !== undefined && link.workspaceId !== workspaceId)) continue;
      for (const tag of link.tags) tags.add(tag);
    }
    return [...tags].sort();
  }

  async listByCursor(
    workspaceId: string,
    cursor: string | null,
    limit: number,
    filter: LinkCursorFilter = {},
  ): Promise<CursorPage<Link>> {
    const rows = [...this.rows.values()]
      .filter(
        (l) =>
          l.workspaceId === workspaceId &&
          l.kind === "link" &&
          !l.deletedAt &&
          (!cursor || l.id < cursor) &&
          (!filter.tag || l.tags.includes(filter.tag)) &&
          (!filter.folder || (filter.folder === "none" ? l.folderId === null : l.folderId === filter.folder)),
      )
      .sort((a, b) => (a.id < b.id ? 1 : -1));
    const items = rows.slice(0, limit);
    return { items, nextCursor: rows.length > limit ? (items.at(-1)?.id ?? null) : null };
  }

  async moveToWorkspace(
    ids: readonly string[],
    fromWorkspaceId: string,
    toWorkspaceId: string,
  ): Promise<number> {
    let moved = 0;
    for (const id of ids) {
      const row = this.rows.get(id);
      if (row && !row.deletedAt && row.kind === "link" && row.workspaceId === fromWorkspaceId) {
        row.workspaceId = toWorkspaceId;
        row.folderId = null;
        row.domainId = null;
        moved++;
      }
    }
    return moved;
  }

  async setFolder(ids: readonly string[], folderId: string | null): Promise<number> {
    let changed = 0;
    for (const id of ids) {
      const row = this.rows.get(id);
      if (row && !row.deletedAt) {
        row.folderId = folderId;
        changed++;
      }
    }
    return changed;
  }

  async listAllByUser(userId: string): Promise<Link[]> {
    return [...this.rows.values()].filter((l) => l.userId === userId && !l.deletedAt);
  }

  async update(id: string, patch: LinkPatch): Promise<Link | null> {
    const row = this.rows.get(id);
    if (!row || row.deletedAt) return null;
    Object.assign(row, patch, { updatedAt: this.now() });
    return { ...row };
  }

  async softDelete(ids: readonly string[], at: Date): Promise<number> {
    let n = 0;
    for (const id of ids) {
      const row = this.rows.get(id);
      if (row && !row.deletedAt) {
        row.deletedAt = at;
        row.isEnabled = false;
        row.claimTokenHash = null;
        n++;
      }
    }
    return n;
  }

  async setEnabled(ids: readonly string[], enabled: boolean): Promise<number> {
    let n = 0;
    for (const id of ids) {
      const row = this.rows.get(id);
      if (row && !row.deletedAt) {
        row.isEnabled = enabled;
        n++;
      }
    }
    return n;
  }

  async consumeAccess(id: string): Promise<ConsumedAccess | null> {
    const row = this.rows.get(id);
    if (!row || row.deletedAt) return null;
    if (row.maxClicks !== null && row.clickCount >= row.maxClicks) return null;
    row.clickCount += 1;
    return { destinationUrl: row.destinationUrl, clickCount: row.clickCount };
  }

  async listExpiredBetween(
    workspaceId: string,
    after: Date,
    upTo: Date,
    limit: number,
    afterId?: string,
  ): Promise<Link[]> {
    return [...this.rows.values()]
      .filter(
        (l) =>
          l.workspaceId === workspaceId &&
          !l.deletedAt &&
          l.isEnabled &&
          l.expiresAt !== null &&
          (l.expiresAt > after ||
            (afterId !== undefined && l.expiresAt.getTime() === after.getTime() && l.id > afterId)) &&
          l.expiresAt <= upTo,
      )
      .sort(
        (a, b) =>
          (a.expiresAt?.getTime() ?? 0) - (b.expiresAt?.getTime() ?? 0) ||
          (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
      )
      .slice(0, limit)
      .map((l) => ({ ...l }));
  }

  async findByClaimTokenHashes(hashes: readonly string[]): Promise<Link[]> {
    const wanted = new Set(hashes);
    return [...this.rows.values()].filter(
      (l) => l.claimTokenHash !== null && wanted.has(l.claimTokenHash) && !l.workspaceId && !l.deletedAt,
    );
  }

  async claim(ids: readonly string[], userId: string, workspaceId: string): Promise<number> {
    let n = 0;
    for (const id of ids) {
      const row = this.rows.get(id);
      if (row && !row.workspaceId && !row.deletedAt) {
        row.userId = userId;
        row.workspaceId = workspaceId;
        row.claimTokenHash = null;
        n++;
      }
    }
    return n;
  }

  async overview(workspaceId: string | undefined): Promise<UserOverviewStats> {
    const owned = [...this.rows.values()].filter(
      (l) =>
        !l.deletedAt && l.kind === "link" && (workspaceId === undefined || l.workspaceId === workspaceId),
    );
    return { totalLinks: owned.length, clicks7d: 0, clicks30d: 0, topLinks: [], daily: [] };
  }

  async totalsByCreator(userId: string): Promise<CreatorTotals> {
    const mine = [...this.rows.values()].filter((l) => !l.deletedAt && l.userId === userId);
    return { links: mine.length, clicks: mine.reduce((sum, l) => sum + l.clickCount, 0) };
  }

  async count(): Promise<number> {
    return [...this.rows.values()].filter((l) => !l.deletedAt).length;
  }
}
