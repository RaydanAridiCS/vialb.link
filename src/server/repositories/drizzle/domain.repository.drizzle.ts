import "server-only";
import { and, asc, count, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import type { Database } from "@/server/db/client";
import { domains, links } from "@/server/db/schema";
import type { Domain, DomainPatch, NewDomain } from "@/server/domain/types";
import type { DomainWithCount, IDomainRepository } from "@/server/repositories/domain.repository";
import { rethrowUniqueViolation } from "./pg-errors";

export class DrizzleDomainRepository implements IDomainRepository {
  constructor(private readonly db: Database) {}

  async list(workspaceId: string): Promise<DomainWithCount[]> {
    const rows = await this.db
      .select({
        domain: domains,
        linkCount: sql<number>`count(${links.id})::int`,
      })
      .from(domains)
      .leftJoin(links, and(eq(links.domainId, domains.id), isNull(links.deletedAt), eq(links.kind, "link")))
      .where(eq(domains.workspaceId, workspaceId))
      .groupBy(domains.id)
      .orderBy(asc(domains.hostname));
    return rows.map((row) => ({ ...row.domain, linkCount: Number(row.linkCount) }));
  }

  async findById(id: string): Promise<Domain | null> {
    const [row] = await this.db.select().from(domains).where(eq(domains.id, id)).limit(1);
    return row ?? null;
  }

  async findManyByIds(ids: readonly string[]): Promise<Domain[]> {
    if (ids.length === 0) return [];
    return this.db
      .select()
      .from(domains)
      .where(inArray(domains.id, [...new Set(ids)]));
  }

  async findVerifiedByHostname(hostname: string): Promise<Domain | null> {
    const [row] = await this.db
      .select()
      .from(domains)
      .where(and(eq(domains.hostname, hostname), isNotNull(domains.verifiedAt)))
      .limit(1);
    return row ?? null;
  }

  async count(workspaceId: string): Promise<number> {
    const [row] = await this.db
      .select({ total: count() })
      .from(domains)
      .where(eq(domains.workspaceId, workspaceId));
    return row?.total ?? 0;
  }

  async create(input: NewDomain): Promise<Domain> {
    try {
      const [row] = await this.db.insert(domains).values(input).returning();
      if (!row) throw new Error("Domain insert returned nothing");
      return row;
    } catch (error) {
      rethrowUniqueViolation(error);
    }
  }

  async update(id: string, patch: DomainPatch): Promise<Domain | null> {
    if (Object.keys(patch).length === 0) return this.findById(id);
    try {
      const [row] = await this.db.update(domains).set(patch).where(eq(domains.id, id)).returning();
      return row ?? null;
    } catch (error) {
      rethrowUniqueViolation(error);
    }
  }

  async delete(id: string): Promise<boolean> {
    const deleted = await this.db.delete(domains).where(eq(domains.id, id)).returning({ id: domains.id });
    return deleted.length > 0;
  }
}
