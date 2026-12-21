import "server-only";
import { and, count, desc, eq, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { Database } from "@/server/db/client";
import { adminActions, user } from "@/server/db/schema";
import type { AdminAction, AdminActionQuery, NewAdminAction, Page } from "@/server/domain/types";
import type { IAdminLogRepository } from "@/server/repositories/admin-log.repository";

const actor = alias(user, "actor");
const targetUser = alias(user, "target_user");

export class DrizzleAdminLogRepository implements IAdminLogRepository {
  constructor(private readonly db: Database) {}

  async add(actorId: string, entries: readonly NewAdminAction[], at: Date): Promise<void> {
    if (entries.length === 0) return;
    await this.db.insert(adminActions).values(
      entries.map((entry) => ({
        actorId,
        action: entry.action,
        targetType: entry.targetType,
        targetId: entry.targetId,
        targetLabel: entry.targetLabel ?? null,
        details: entry.details ?? {},
        createdAt: at,
      })),
    );
  }

  async list(query: AdminActionQuery): Promise<Page<AdminAction>> {
    const where: SQL | undefined = query.userId
      ? and(eq(adminActions.targetType, "user"), eq(adminActions.targetId, query.userId))
      : undefined;
    const [rows, totals] = await Promise.all([
      this.db
        .select({
          id: adminActions.id,
          actorId: adminActions.actorId,
          actorName: actor.name,
          action: adminActions.action,
          targetType: adminActions.targetType,
          targetId: adminActions.targetId,
          storedLabel: adminActions.targetLabel,
          targetUserName: targetUser.name,
          details: adminActions.details,
          createdAt: adminActions.createdAt,
        })
        .from(adminActions)
        .leftJoin(actor, eq(actor.id, adminActions.actorId))
        .leftJoin(
          targetUser,
          and(eq(adminActions.targetType, "user"), eq(targetUser.id, adminActions.targetId)),
        )
        .where(where)
        .orderBy(desc(adminActions.createdAt), desc(adminActions.id))
        .limit(query.pageSize)
        .offset((query.page - 1) * query.pageSize),
      this.db.select({ total: count() }).from(adminActions).where(where),
    ]);
    return {
      items: rows.map(({ storedLabel, targetUserName, ...row }) => ({
        ...row,
        targetLabel: row.targetType === "user" ? targetUserName : storedLabel,
      })),
      total: totals[0]?.total ?? 0,
      page: query.page,
      pageSize: query.pageSize,
    };
  }
}
