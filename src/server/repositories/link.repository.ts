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

/** Who holds a short code; enough to tell "mine, same destination" from "taken". */
export type CodeHolder = Pick<Link, "code" | "userId" | "workspaceId" | "destinationUrl" | "deletedAt">;

/** Optional filters of the cursor-paginated list (the REST API). */
export interface LinkCursorFilter {
  /** Normalized tag. */
  tag?: string;
  /** A folder id, or `none`. */
  folder?: string;
}

export interface ConsumedAccess {
  destinationUrl: string;
  /** The link's click count including this access. */
  clickCount: number;
}

export interface ILinkRepository {
  /** Inserts a link. Throws `UniqueViolationError` when the code is taken (incl. soft-deleted). */
  create(input: NewLink): Promise<Link>;
  findById(id: string): Promise<Link | null>;
  /** Active (not soft-deleted) links with these ids, in no particular order. */
  findManyByIds(ids: readonly string[]): Promise<Link[]>;
  /** Active (not soft-deleted) link by exact, case-sensitive code. */
  findByCode(code: string): Promise<Link | null>;
  /** The live link behind a public stats token, if any. */
  findByStatsToken(token: string): Promise<Link | null>;
  /** Holders of the given codes, soft-deleted links included (their codes stay reserved). */
  findCodeHolders(codes: readonly string[]): Promise<CodeHolder[]>;
  list(query: LinkListQuery): Promise<Page<Link>>;
  /** Distinct tags across a workspace's non-deleted links, sorted alphabetically. `undefined` = every workspace (admin). */
  listTags(workspaceId: string | undefined): Promise<string[]>;
  /** Bio page buttons (kind `bio_button`) are excluded from lists unless the query asks for `any`. */
  listByCursor(
    workspaceId: string,
    cursor: string | null,
    limit: number,
    filter?: LinkCursorFilter,
  ): Promise<CursorPage<Link>>;
  /**
   * Hands live links of `fromWorkspaceId` to `toWorkspaceId` and takes them out of any folder and off any custom
   * domain (both belong to a workspace). Everything else about a link, clicks included, stays. Returns how many moved.
   */
  /** Their preview-page pictures move with them. */
  moveToWorkspace(ids: readonly string[], fromWorkspaceId: string, toWorkspaceId: string): Promise<number>;
  /** Files these links in a folder (or none). Returns how many changed. */
  setFolder(ids: readonly string[], folderId: string | null): Promise<number>;
  /** Every non-deleted link a user created, in any workspace (data export). */
  listAllByUser(userId: string): Promise<Link[]>;
  update(id: string, patch: LinkPatch): Promise<Link | null>;
  softDelete(ids: readonly string[], at: Date): Promise<number>;
  setEnabled(ids: readonly string[], enabled: boolean): Promise<number>;
  /**
   * Atomically consumes one access if the link is under its limit:
   * `UPDATE … SET click_count = click_count + 1 WHERE … click_count < max_clicks RETURNING …`.
   * Returns the destination and the new count (each count is returned to exactly one caller), or `null` when the
   * limit is reached.
   */
  consumeAccess(id: string): Promise<ConsumedAccess | null>;
  /**
   * Live, enabled links of a workspace whose expiry falls in `(after, upTo]`, earliest first (then by id): the links
   * that expired since the last look (webhooks). With `afterId`, links expiring exactly at `after` with a larger id
   * are included too, so pages can continue where the previous one stopped.
   */
  listExpiredBetween(
    workspaceId: string,
    after: Date,
    upTo: Date,
    limit: number,
    afterId?: string,
  ): Promise<Link[]>;
  findByClaimTokenHashes(hashes: readonly string[]): Promise<Link[]>;
  /** Clears the claim token and moves unclaimed links into a workspace; returns how many were claimed. */
  claim(ids: readonly string[], userId: string, workspaceId: string): Promise<number>;
  overview(workspaceId: string | undefined, now: Date): Promise<UserOverviewStats>;
  /** Live links (bio page buttons included) this person created in any workspace, and their counted visits. */
  totalsByCreator(userId: string): Promise<CreatorTotals>;
  count(): Promise<number>;
}
