import { v7 as uuidv7 } from "uuid";
import type { BioSubscriber, NewBioSubscriber } from "@/server/domain/types";
import type { IBioSubscriberRepository } from "@/server/repositories/bio-subscriber.repository";

export class InMemoryBioSubscriberRepository implements IBioSubscriberRepository {
  rows: BioSubscriber[] = [];

  async add(subscriber: NewBioSubscriber): Promise<boolean> {
    if (this.rows.some((r) => r.userId === subscriber.userId && r.email === subscriber.email)) return false;
    this.rows.push({ ...subscriber, id: uuidv7() });
    return true;
  }

  async count(userId: string): Promise<number> {
    return this.rows.filter((r) => r.userId === userId).length;
  }

  async list(
    userId: string,
    { query, offset, limit }: { query: string; offset: number; limit: number },
  ): Promise<{ items: BioSubscriber[]; total: number }> {
    const found = this.rows
      .filter((r) => r.userId === userId && r.email.includes(query))
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || b.id.localeCompare(a.id));
    return { items: found.slice(offset, offset + limit), total: found.length };
  }

  async remove(userId: string, id: string): Promise<void> {
    this.rows = this.rows.filter((r) => r.userId !== userId || r.id !== id);
  }
}
