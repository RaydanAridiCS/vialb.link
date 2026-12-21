import { v7 as uuidv7 } from "uuid";
import type { Domain, DomainPatch, NewDomain } from "@/server/domain/types";
import { UniqueViolationError } from "@/server/errors";
import type { DomainWithCount, IDomainRepository } from "@/server/repositories/domain.repository";
import type { InMemoryLinkRepository } from "./link.repository.memory";

export class InMemoryDomainRepository implements IDomainRepository {
  readonly rows = new Map<string, Domain>();

  constructor(
    private readonly linkRepo: InMemoryLinkRepository,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async list(workspaceId: string): Promise<DomainWithCount[]> {
    return [...this.rows.values()]
      .filter((d) => d.workspaceId === workspaceId)
      .sort((a, b) => a.hostname.localeCompare(b.hostname))
      .map((d) => ({
        ...d,
        linkCount: [...this.linkRepo.rows.values()].filter(
          (l) => l.domainId === d.id && !l.deletedAt && l.kind === "link",
        ).length,
      }));
  }

  async findById(id: string): Promise<Domain | null> {
    const row = this.rows.get(id);
    return row ? { ...row } : null;
  }

  async findManyByIds(ids: readonly string[]): Promise<Domain[]> {
    return [...new Set(ids)].flatMap((id) => {
      const row = this.rows.get(id);
      return row ? [{ ...row }] : [];
    });
  }

  async findVerifiedByHostname(hostname: string): Promise<Domain | null> {
    const row = [...this.rows.values()].find((d) => d.hostname === hostname && d.verifiedAt !== null);
    return row ? { ...row } : null;
  }

  async count(workspaceId: string): Promise<number> {
    return [...this.rows.values()].filter((d) => d.workspaceId === workspaceId).length;
  }

  async create(input: NewDomain): Promise<Domain> {
    const clash = [...this.rows.values()].some(
      (d) => d.workspaceId === input.workspaceId && d.hostname === input.hostname,
    );
    if (clash) throw new UniqueViolationError("domains_workspace_hostname_unique");
    const row: Domain = {
      id: uuidv7(),
      ...input,
      verifiedAt: null,
      lastCheckedAt: null,
      rootRedirectUrl: null,
      createdAt: this.now(),
    };
    this.rows.set(row.id, row);
    return { ...row };
  }

  async update(id: string, patch: DomainPatch): Promise<Domain | null> {
    const row = this.rows.get(id);
    if (!row) return null;
    const next = { ...row, ...patch };
    if (
      next.verifiedAt !== null &&
      [...this.rows.values()].some(
        (d) => d.id !== id && d.hostname === next.hostname && d.verifiedAt !== null,
      )
    ) {
      throw new UniqueViolationError("domains_verified_hostname_unique");
    }
    this.rows.set(id, next);
    return { ...next };
  }

  async delete(id: string): Promise<boolean> {
    if (!this.rows.delete(id)) return false;
    for (const link of this.linkRepo.rows.values()) if (link.domainId === id) link.domainId = null;
    return true;
  }
}
