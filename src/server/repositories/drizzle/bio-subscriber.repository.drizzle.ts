import "server-only";
import { and, count, desc, eq, sql, type SQL } from "drizzle-orm";
import type { Database } from "@/server/db/client";
import { bioSubscribers } from "@/server/db/schema";
import type { BioSubscriber, NewBioSubscriber } from "@/server/domain/types";
import type { IBioSubscriberRepository } from "@/server/repositories/bio-subscriber.repository";

export class DrizzleBioSubscriberRepository implements IBioSubscriberRepository {
  constructor(private readonly db: Database) {}

  async add(subscriber: NewBioSubscriber): Promise<boolean> {
    const rows = await this.db
      .insert(bioSubscribers)
      .values(subscriber)
      .onConflictDoNothing({ target: [bioSubscribers.userId, bioSubscribers.email] })
      .returning({ id: bioSubscribers.id });
    return rows.length > 0;
  }

  async count(userId: string): Promise<number> {
    return this.countWhere(eq(bioSubscribers.userId, userId));
  }

  async list(
    userId: string,
    { query, offset, limit }: { query: string; offset: number; limit: number },
  ): Promise<{ items: BioSubscriber[]; total: number }> {
    const where = and(
      eq(bioSubscribers.userId, userId),
      // `strpos`, not `like`: an address may contain `_` and `%`, which mean something else there.
      query ? sql`strpos(${bioSubscribers.email}, ${query}) > 0` : undefined,
    );
    const [items, total] = await Promise.all([
      this.db
        .select()
        .from(bioSubscribers)
        .where(where)
        .orderBy(desc(bioSubscribers.createdAt), desc(bioSubscribers.id))
        .offset(offset)
        .limit(limit),
      this.countWhere(where),
    ]);
    return { items, total };
  }

  async remove(userId: string, id: string): Promise<void> {
    await this.db
      .delete(bioSubscribers)
      .where(and(eq(bioSubscribers.userId, userId), eq(bioSubscribers.id, id)));
  }

  private async countWhere(where: SQL | undefined): Promise<number> {
    const [row] = await this.db.select({ total: count() }).from(bioSubscribers).where(where);
    return row?.total ?? 0;
  }
}
