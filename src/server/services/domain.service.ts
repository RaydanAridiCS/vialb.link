import { can } from "@/lib/permissions";
import {
  HOSTNAME_PROBLEM_MESSAGES,
  isSiteHostname,
  MAX_DOMAINS_PER_WORKSPACE,
  normalizeHostname,
  verificationRecordName,
  verificationRecordValue,
} from "@/lib/domains";
import { domainBaseUrl } from "@/lib/domains";
import type { Actor, Domain, Link } from "@/server/domain/types";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UniqueViolationError,
  ValidationError,
} from "@/server/errors";
import { randomToken } from "@/server/lib/hashing";
import type { Clock } from "@/server/ports/clock";
import type { DnsResolver } from "@/server/ports/dns-resolver";
import type { DomainWithCount, IDomainRepository } from "@/server/repositories/domain.repository";
import type { AbuseService } from "./abuse.service";
import { requireUser, type UserActor } from "./authorization";

export interface DomainServiceDeps {
  domains: IDomainRepository;
  dns: DnsResolver;
  clock: Clock;
  abuse: Pick<AbuseService, "assertDestinationAllowed">;
  /** The host name people point their domain at (`CUSTOM_DOMAINS_TARGET`); `null` = custom domains are off. */
  target: string | null;
  /** This site's own host names. Nobody can add them, or names under them. */
  siteHosts: readonly string[];
  /** How long a host lookup is remembered, in milliseconds. */
  cacheMs?: number;
}

export interface VerifyResult {
  domain: Domain;
  /** The TXT record was found with the right value (now or earlier). */
  verified: boolean;
  /** Whether the name points at this server; `null` when DNS could not tell. */
  pointsHere: boolean | null;
}

/** Where a link's short address lives: `https://<its domain>`, or this site when it has none (or it is gone). */
export async function linkBaseUrl(
  domains: Pick<DomainService, "hostnames"> | undefined,
  siteUrl: string,
  link: Pick<Link, "domainId">,
): Promise<string> {
  if (!link.domainId || !domains) return siteUrl;
  const hostname = (await domains.hostnames([link.domainId])).get(link.domainId);
  return hostname ? domainBaseUrl(hostname) : siteUrl;
}

const ROLE_TOO_LOW = "Only owners and admins of this workspace can manage its domains.";
const OFF = "Custom domains are not turned on for this site.";

/**
 * Domains belong to a workspace. Owners and admins add them, prove they control them with a TXT record, and
 * remove them; everyone in the workspace sees them, and editors can put links on verified ones.
 */
export class DomainService {
  private readonly cache = new Map<string, { domain: Domain | null; until: number }>();

  constructor(private readonly deps: DomainServiceDeps) {}

  get isEnabled(): boolean {
    return this.deps.target !== null;
  }

  get target(): string | null {
    return this.deps.target;
  }

  async list(actor: Actor): Promise<DomainWithCount[]> {
    const user = requireUser(actor);
    return this.deps.domains.list(user.workspace.id);
  }

  /** The verified domains links in the actor's workspace can use. Empty while custom domains are off. */
  async usable(actor: Actor): Promise<Domain[]> {
    if (!this.isEnabled) return [];
    return (await this.list(actor)).filter((d) => d.verifiedAt !== null);
  }

  async add(actor: Actor, input: string): Promise<Domain> {
    const user = this.requireManager(actor);
    if (!this.isEnabled) throw new ValidationError(OFF);
    const { hostname, problem } = normalizeHostname(input);
    if (problem !== null)
      throw new ValidationError(HOSTNAME_PROBLEM_MESSAGES[problem], { field: "hostname" });
    const own = [...this.deps.siteHosts, ...(this.deps.target ? [this.deps.target] : [])];
    if (isSiteHostname(hostname, own)) {
      throw new ValidationError("That name belongs to this site. Use a domain of your own.", {
        field: "hostname",
      });
    }
    if ((await this.deps.domains.count(user.workspace.id)) >= MAX_DOMAINS_PER_WORKSPACE) {
      throw new ValidationError(`A workspace can have at most ${MAX_DOMAINS_PER_WORKSPACE} domains`, {
        field: "hostname",
      });
    }
    try {
      return await this.deps.domains.create({
        workspaceId: user.workspace.id,
        hostname,
        verificationToken: randomToken(16),
        createdBy: user.userId,
      });
    } catch (error) {
      if (error instanceof UniqueViolationError) {
        throw new ConflictError("This workspace already has that domain", { field: "hostname" });
      }
      throw error;
    }
  }

  /** Looks for the TXT record, and marks the domain verified when it is there. Safe to call again. */
  async verify(actor: Actor, id: string): Promise<VerifyResult> {
    const domain = await this.managed(actor, id);
    const now = this.deps.clock.now();
    let verified = domain.verifiedAt !== null;
    if (!verified) {
      const expected = verificationRecordValue(domain.verificationToken);
      const records = await this.deps.dns.txt(verificationRecordName(domain.hostname)).catch(() => []);
      verified = records.some((record) => record.trim() === expected);
    }
    let updated: Domain | null;
    try {
      updated = await this.deps.domains.update(domain.id, {
        lastCheckedAt: now,
        ...(verified && domain.verifiedAt === null ? { verifiedAt: now } : {}),
      });
    } catch (error) {
      if (error instanceof UniqueViolationError) {
        throw new ConflictError("Another workspace on this site already uses this domain.");
      }
      throw error;
    }
    if (!updated) throw new NotFoundError("Domain not found");
    this.forget(updated.hostname);
    return { domain: updated, verified, pointsHere: await this.pointsHere(updated.hostname) };
  }

  /** Where the bare domain sends visitors. `null` sends them to this site's front page. */
  async setRootRedirect(actor: Actor, id: string, url: string | null): Promise<Domain> {
    const domain = await this.managed(actor, id);
    const value = url?.trim() || null;
    if (value !== null) {
      try {
        await this.deps.abuse.assertDestinationAllowed(value);
      } catch (error) {
        if (error instanceof ValidationError)
          throw new ValidationError(error.message, { field: "rootRedirectUrl" });
        throw error;
      }
    }
    const updated = await this.deps.domains.update(domain.id, { rootRedirectUrl: value });
    if (!updated) throw new NotFoundError("Domain not found");
    this.forget(updated.hostname);
    return updated;
  }

  /** Removes the domain. Its links stay and are served on this site's own address again. */
  async remove(actor: Actor, id: string): Promise<void> {
    const domain = await this.managed(actor, id);
    await this.deps.domains.delete(domain.id);
    this.forget(domain.hostname);
  }

  /** A domain links in `workspaceId` may use, or a validation error saying why not. */
  async assertUsable(workspaceId: string | null, domainId: string): Promise<Domain> {
    if (!this.isEnabled) throw new ValidationError(OFF, { field: "domainId" });
    const domain = await this.deps.domains.findById(domainId);
    if (!domain || workspaceId === null || domain.workspaceId !== workspaceId) {
      throw new ValidationError("That domain is not in this workspace", { field: "domainId" });
    }
    if (domain.verifiedAt === null) {
      throw new ValidationError("Verify the domain before putting links on it", { field: "domainId" });
    }
    return domain;
  }

  /**
   * The verified domain behind a request's host name, or `null` (unknown, not verified, or custom domains off).
   * No authorization: this is what the public redirect asks. Answers are remembered for a short while.
   */
  async forHost(hostname: string): Promise<Domain | null> {
    if (!this.isEnabled) return null;
    const now = this.deps.clock.now().getTime();
    const cached = this.cache.get(hostname);
    if (cached && cached.until > now) return cached.domain;
    const domain = await this.deps.domains.findVerifiedByHostname(hostname);
    if (this.cache.size > 5000) this.cache.clear();
    this.cache.set(hostname, { domain, until: now + (this.deps.cacheMs ?? 30_000) });
    return domain;
  }

  /** Host names by domain id, for building short addresses. */
  async hostnames(ids: readonly (string | null)[]): Promise<Map<string, string>> {
    const wanted = ids.filter((id): id is string => id !== null);
    if (wanted.length === 0) return new Map();
    const rows = await this.deps.domains.findManyByIds(wanted);
    return new Map(rows.map((d) => [d.id, d.hostname]));
  }

  /** Whether `hostname` points at the target, by CNAME or by sharing an address with it. */
  private async pointsHere(hostname: string): Promise<boolean | null> {
    const target = this.deps.target;
    if (!target) return null;
    try {
      const [theirs, ours] = await Promise.all([
        this.deps.dns.target(hostname),
        this.deps.dns.target(target),
      ]);
      if (theirs.cnames.includes(target)) return true;
      if (theirs.addresses.length === 0) return false;
      return theirs.addresses.some((address) => ours.addresses.includes(address));
    } catch {
      return null;
    }
  }

  private forget(hostname: string) {
    this.cache.delete(hostname);
  }

  private requireManager(actor: Actor): UserActor {
    const user = requireUser(actor);
    if (user.role !== "admin" && !can(user.workspace.role, "workspace:update")) {
      throw new ForbiddenError(ROLE_TOO_LOW);
    }
    return user;
  }

  private async managed(actor: Actor, id: string): Promise<Domain> {
    const user = this.requireManager(actor);
    const domain = await this.deps.domains.findById(id);
    if (!domain || domain.workspaceId !== user.workspace.id) throw new NotFoundError("Domain not found");
    return domain;
  }
}
