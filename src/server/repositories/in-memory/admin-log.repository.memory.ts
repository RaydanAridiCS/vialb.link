import { v7 as uuidv7 } from "uuid";
import type { AdminAction, AdminActionQuery, NewAdminAction, Page } from "@/server/domain/types";
import type { IAdminLogRepository } from "@/server/repositories/admin-log.repository";
import type { InMemoryUserRepository } from "./other.repositories.memory";

export class InMemoryAdminLogRepository implements IAdminLogRepository {
  readonly rows: (Omit<AdminAction, "actorName"> & { seq: number })[] = [];
  private seq = 0;

  constructor(private readonly users: InMemoryUserRepository) {}

  async add(actorId: string, entries: readonly NewAdminAction[], at: Date): Promise<void> {
    for (const entry of entries) {
      this.rows.push({
        id: uuidv7(),
        seq: this.seq++,
        actorId,
        action: entry.action,
        targetType: entry.targetType,
        targetId: entry.targetId,
        targetLabel: entry.targetLabel ?? null,
        details: entry.details ?? {},
        createdAt: at,
      });
    }
  }

  async list(query: AdminActionQuery): Promise<Page<AdminAction>> {
    const matching = this.rows
      .filter((row) => !query.userId || (row.targetType === "user" && row.targetId === query.userId))
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || b.seq - a.seq);
    const start = (query.page - 1) * query.pageSize;
    const items = await Promise.all(
      matching.slice(start, start + query.pageSize).map(async ({ seq: _seq, ...row }) => ({
        ...row,
        actorName: row.actorId ? ((await this.users.findById(row.actorId))?.name ?? null) : null,
        targetLabel:
          row.targetType === "user"
            ? row.targetId
              ? ((await this.users.findById(row.targetId))?.name ?? null)
              : null
            : row.targetLabel,
      })),
    );
    return { items, total: matching.length, page: query.page, pageSize: query.pageSize };
  }
}
