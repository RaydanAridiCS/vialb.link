import type { Domain, DomainPatch, NewDomain } from "@/server/domain/types";

export type DomainWithCount = Domain & {
  /** Live links (not bio page buttons) on the domain. */
  linkCount: number;
};

export interface IDomainRepository {
  /** A workspace's domains, by name, each with how many live links use it. */
  list(workspaceId: string): Promise<DomainWithCount[]>;
  findById(id: string): Promise<Domain | null>;
  findManyByIds(ids: readonly string[]): Promise<Domain[]>;
  /** The workspace that proved it controls this name, if any. Only such a domain answers requests. */
  findVerifiedByHostname(hostname: string): Promise<Domain | null>;
  count(workspaceId: string): Promise<number>;
  /** Throws `UniqueViolationError` when the workspace already added this name. */
  create(input: NewDomain): Promise<Domain>;
  /** Throws `UniqueViolationError` when verifying a name another workspace already verified. */
  update(id: string, patch: DomainPatch): Promise<Domain | null>;
  /** Deletes the domain; its links stay and are served on this site's address again. */
  delete(id: string): Promise<boolean>;
}
