import type { AdminAction, AdminActionQuery, NewAdminAction, Page } from "@/server/domain/types";

export interface IAdminLogRepository {
  /** Stores what an administrator did, one row per entry. */
  add(actorId: string, entries: readonly NewAdminAction[], at: Date): Promise<void>;
  /** Newest first. */
  list(query: AdminActionQuery): Promise<Page<AdminAction>>;
}
