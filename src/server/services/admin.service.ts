import type {
  Actor,
  AdminAction,
  AdminUserDetail,
  CreatorTotals,
  InstanceStats,
  NewAdminAction,
  Page,
} from "@/server/domain/types";
import { NotFoundError } from "@/server/errors";
import type { Clock } from "@/server/ports/clock";
import type { IAdminLogRepository } from "@/server/repositories/admin-log.repository";
import type { IBioRepository } from "@/server/repositories/bio.repository";
import type { IClickRepository } from "@/server/repositories/click.repository";
import type { ILinkRepository } from "@/server/repositories/link.repository";
import type { IUserRepository } from "@/server/repositories/user.repository";
import { requireAdmin } from "./authorization";

/** What the admin area shows about one account. Nothing about where or when the person signs in. */
export interface AdminUserView {
  account: AdminUserDetail;
  totals: CreatorTotals;
  bioPage: { handle: string; isPublished: boolean } | null;
}

export class AdminService {
  constructor(
    private readonly deps: {
      users: IUserRepository;
      links: ILinkRepository;
      clicks: IClickRepository;
      bio: IBioRepository;
      log: IAdminLogRepository;
      clock: Clock;
    },
  ) {}

  async stats(actor: Actor): Promise<InstanceStats> {
    requireAdmin(actor);
    const since = new Date(this.deps.clock.now().getTime() - 24 * 3_600_000);
    const [users, links, clicks, clicks24h] = await Promise.all([
      this.deps.users.count(),
      this.deps.links.count(),
      this.deps.clicks.count(),
      this.deps.clicks.count(since),
    ]);
    return { users, links, clicks, clicks24h };
  }

  async user(actor: Actor, userId: string): Promise<AdminUserView> {
    requireAdmin(actor);
    const [account, totals, bio] = await Promise.all([
      this.deps.users.findDetail(userId),
      this.deps.links.totalsByCreator(userId),
      this.deps.bio.findProfileByUserId(userId),
    ]);
    if (!account) throw new NotFoundError("User not found");
    return { account, totals, bioPage: bio ? { handle: bio.handle, isPublished: bio.isPublished } : null };
  }

  /** Writes down what an administrator just did. Call it after the action succeeded. */
  async record(actor: Actor, entries: NewAdminAction | readonly NewAdminAction[]): Promise<void> {
    const admin = requireAdmin(actor);
    const list: readonly NewAdminAction[] = Array.isArray(entries) ? entries : [entries as NewAdminAction];
    await this.deps.log.add(admin.userId, list, this.deps.clock.now());
  }

  async log(
    actor: Actor,
    query: { userId?: string; page?: number; pageSize?: number } = {},
  ): Promise<Page<AdminAction>> {
    requireAdmin(actor);
    return this.deps.log.list({
      userId: query.userId,
      page: Math.max(1, query.page ?? 1),
      pageSize: Math.min(100, Math.max(1, query.pageSize ?? 25)),
    });
  }
}
