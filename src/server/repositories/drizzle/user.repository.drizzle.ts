import "server-only";
import { and, asc, count, eq, sql } from "drizzle-orm";
import type { Database } from "@/server/db/client";
import { account, user } from "@/server/db/schema";
import type { AdminUserDetail, UserSummary } from "@/server/domain/types";
import type { IUserRepository } from "@/server/repositories/user.repository";

const summaryColumns = {
  id: user.id,
  email: user.email,
  name: user.name,
  role: user.role,
  banned: user.banned,
};

export class DrizzleUserRepository implements IUserRepository {
  constructor(private readonly db: Database) {}

  async count(): Promise<number> {
    const [row] = await this.db.select({ total: count() }).from(user);
    return row?.total ?? 0;
  }

  async findByEmail(email: string): Promise<UserSummary | null> {
    const [row] = await this.db
      .select(summaryColumns)
      .from(user)
      .where(eq(sql`lower(${user.email})`, email.toLowerCase()))
      .limit(1);
    return row ?? null;
  }

  async findById(id: string): Promise<UserSummary | null> {
    const [row] = await this.db.select(summaryColumns).from(user).where(eq(user.id, id)).limit(1);
    return row ?? null;
  }

  async findDetail(id: string): Promise<AdminUserDetail | null> {
    const [[row], methods] = await Promise.all([
      this.db
        .select({
          ...summaryColumns,
          emailVerified: user.emailVerified,
          twoFactorEnabled: user.twoFactorEnabled,
          banReason: user.banReason,
          banExpires: user.banExpires,
          createdAt: user.createdAt,
        })
        .from(user)
        .where(eq(user.id, id))
        .limit(1),
      this.db
        .selectDistinct({ providerId: account.providerId })
        .from(account)
        .where(eq(account.userId, id))
        .orderBy(asc(account.providerId)),
    ]);
    if (!row) return null;
    return {
      ...row,
      twoFactorEnabled: row.twoFactorEnabled ?? false,
      signInMethods: methods.map((m) => m.providerId),
    };
  }

  async hasPassword(userId: string): Promise<boolean> {
    const [row] = await this.db
      .select({ id: account.id })
      .from(account)
      .where(and(eq(account.userId, userId), eq(account.providerId, "credential")))
      .limit(1);
    return row !== undefined;
  }

  async findFirstAdmin(): Promise<UserSummary | null> {
    const [row] = await this.db
      .select(summaryColumns)
      .from(user)
      .where(eq(user.role, "admin"))
      .orderBy(asc(user.createdAt))
      .limit(1);
    return row ?? null;
  }
}
