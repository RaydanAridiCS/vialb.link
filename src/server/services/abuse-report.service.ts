import {
  parseReportedAddress,
  REPORT_ADDRESS_MAX,
  REPORT_DETAILS_MAX,
  type ReportReason,
} from "@/lib/abuse-reports";
import { handleProblem, normalizeHandle } from "@/lib/bio";
import { RATE_LIMITS } from "@/lib/constants";
import { isOwnHost, isSiteHostname } from "@/lib/domains";
import type {
  Actor,
  BioProfile,
  Link,
  OpenReportCase,
  Page,
  ReportTarget,
  UserSummary,
} from "@/server/domain/types";
import { NotFoundError, ValidationError } from "@/server/errors";
import { isExpired } from "@/server/lib/expiry";
import type { Clock } from "@/server/ports/clock";
import type { RateLimiter } from "@/server/ports/rate-limiter";
import type { IAbuseReportRepository } from "@/server/repositories/abuse-report.repository";
import type { IAdminLogRepository } from "@/server/repositories/admin-log.repository";
import type { IBioRepository } from "@/server/repositories/bio.repository";
import type { ILinkRepository } from "@/server/repositories/link.repository";
import type { IUserRepository } from "@/server/repositories/user.repository";
import type { AbuseService } from "./abuse.service";
import { requireAdmin } from "./authorization";
import type { DomainService } from "./domain.service";
import type { LinkService } from "./link.service";

export interface SubmitReportCommand {
  /** What the person pasted: an address, `@name` or a short code. */
  address: string;
  reason: ReportReason;
  details: string;
  /** A field people cannot see. Whatever fills it in is not a person. */
  website: string;
  captchaToken?: string;
  ip: string | null;
}

/** `online`: anyone can open it now. `offline`: it is still there, but switched off. `deleted`: gone. */
export type ReportedState = "online" | "offline" | "deleted";

export interface ReportCaseDto extends Omit<OpenReportCase, "latestAt" | "notes"> {
  latestAt: string;
  notes: { id: string; reason: ReportReason; details: string; createdAt: string }[];
  state: ReportedState;
  /** `null` for links made without an account. */
  owner: { id: string; name: string; email: string; role: string | null; banned: boolean } | null;
  /** Everywhere a link can send people, its smart-routing rules included: scams like to hide behind those. */
  destinations: string[];
  /** What a bio page says about itself. */
  page: { displayName: string | null; bio: string | null } | null;
}

export interface AbuseReportServiceDeps {
  reports: IAbuseReportRepository;
  links: ILinkRepository;
  linkService: Pick<LinkService, "delete">;
  bio: IBioRepository;
  users: IUserRepository;
  adminLog: IAdminLogRepository;
  abuse: AbuseService;
  limiter: RateLimiter;
  domains: Pick<DomainService, "forHost">;
  /** This site's own host names. */
  siteHosts: readonly string[];
  clock: Clock;
}

const NOTHING_THERE =
  "We can't find a link or a page at this address. Bio pages start with an @, like @name.";

/**
 * Reports from visitors about short links and bio pages, and what administrators do with them. A report never takes
 * anything offline by itself, or a few people could switch off anyone's page. Who sent it is not kept.
 */
export class AbuseReportService {
  constructor(private readonly deps: AbuseReportServiceDeps) {}

  /** Resolves the same way when a report is dropped as a repeat, so nobody learns how much gets through. */
  async submit(actor: Actor, cmd: SubmitReportCommand): Promise<void> {
    if (cmd.website) return;
    const { abuse, limiter, reports, clock } = this.deps;
    if (cmd.address.length > REPORT_ADDRESS_MAX || cmd.details.length > REPORT_DETAILS_MAX) {
      throw new ValidationError("That is too long");
    }
    await abuse.enforceRateLimit(`report:ip:${cmd.ip ?? "unknown"}`, RATE_LIMITS.abuseReportIp);
    if (actor.kind !== "user") await abuse.assertCaptcha(cmd.captchaToken, cmd.ip);

    const found = await this.find(cmd.address);
    if (!found) throw new NotFoundError(NOTHING_THERE, { field: "address" });
    const { target, label, button } = found;

    const key = `${target.type}:${target.id}`;
    const fits = async (name: string, rule: { limit: number; windowMs: number }) =>
      (await limiter.consume(name, rule.limit, rule.windowMs)).allowed;
    if (cmd.ip !== null && !(await fits(`report:same:${cmd.ip}:${key}`, RATE_LIMITS.abuseReportSame))) return;
    if (!(await fits(`report:target:${key}`, RATE_LIMITS.abuseReportTarget))) return;

    const details = [button ? `About the button /${button}` : "", cmd.details.trim()].filter(Boolean);
    await reports.add({
      target,
      label,
      reason: cmd.reason,
      details: details.length > 0 ? details.join("\n") : null,
      createdAt: clock.now(),
    });
  }

  /** How many links and pages wait for a decision. */
  async openCount(actor: Actor): Promise<number> {
    requireAdmin(actor);
    return this.deps.reports.countOpen();
  }

  async listOpen(
    actor: Actor,
    query: { page?: number; pageSize?: number } = {},
  ): Promise<Page<ReportCaseDto>> {
    requireAdmin(actor);
    const cases = await this.deps.reports.listOpen({
      page: Math.max(1, query.page ?? 1),
      pageSize: Math.min(50, Math.max(1, query.pageSize ?? 20)),
    });
    return { ...cases, items: await Promise.all(cases.items.map((entry) => this.describe(entry))) };
  }

  /** Nothing wrong with it, or nothing left to do. */
  async dismiss(actor: Actor, target: ReportTarget): Promise<void> {
    const admin = requireAdmin(actor);
    const at = this.deps.clock.now();
    const { closed, label } = await this.deps.reports.close(target, {
      outcome: "dismissed",
      closedBy: admin.userId,
      at,
    });
    if (closed === 0) return;
    await this.deps.adminLog.add(
      admin.userId,
      [
        target.type === "link"
          ? { action: "report.dismissed", targetType: "link", targetId: target.id, targetLabel: label }
          : { action: "report.dismissed", targetType: "user", targetId: target.id },
      ],
      at,
    );
  }

  /** Deletes the reported link. Its owner could switch a disabled link back on, but not bring this one back. */
  async deleteLink(actor: Actor, linkId: string): Promise<void> {
    const admin = requireAdmin(actor);
    await this.deps.linkService.delete(actor, [linkId]);
    await this.closeAsActed(admin.userId, { type: "link", id: linkId });
  }

  /** Call after banning someone: their bio page is offline, so the reports about it are dealt with. */
  async ownerBanned(actor: Actor, userId: string): Promise<void> {
    await this.closeAsActed(requireAdmin(actor).userId, { type: "bio_page", id: userId });
  }

  private async closeAsActed(adminId: string, target: ReportTarget): Promise<void> {
    await this.deps.reports.close(target, {
      outcome: "acted",
      closedBy: adminId,
      at: this.deps.clock.now(),
    });
  }

  private async find(
    address: string,
  ): Promise<{ target: ReportTarget; label: string; button?: string } | null> {
    const parsed = parseReportedAddress(address);
    if (!parsed) return null;
    const { siteHosts } = this.deps;
    const ours =
      parsed.host === null || isSiteHostname(parsed.host, siteHosts) || isOwnHost(parsed.host, siteHosts);
    const domain = ours || parsed.host === null ? null : await this.deps.domains.forHost(parsed.host);
    if (!ours && !domain) return null;

    if (parsed.kind === "handle") {
      const handle = normalizeHandle(parsed.handle);
      if (!ours || handleProblem(handle)) return null;
      const profile = await this.deps.bio.findProfileByHandle(handle);
      if (!profile?.isPublished) return null;
      // A banned person's page is offline already, like one that is not published.
      const owner = await this.deps.users.findById(profile.userId);
      return owner?.banned ? null : pageTarget(profile);
    }

    const link = await this.deps.links.findByCode(parsed.code);
    if (!link || (domain && link.domainId !== domain.id)) return null;
    // The hidden link behind a button of a bio page: the page is what an administrator can judge.
    const profile =
      link.kind === "bio_button" && link.userId ? await this.deps.bio.findProfileByUserId(link.userId) : null;
    if (profile) return { ...pageTarget(profile), button: link.code };
    return { target: { type: "link", id: link.id }, label: link.code };
  }

  private async describe(entry: OpenReportCase): Promise<ReportCaseDto> {
    const base = {
      ...entry,
      latestAt: entry.latestAt.toISOString(),
      notes: entry.notes.map((note) => ({ ...note, createdAt: note.createdAt.toISOString() })),
    };
    const { users, links, bio, clock } = this.deps;
    if (entry.target.type === "link") {
      const link = await links.findById(entry.target.id);
      const owner = link?.userId ? await users.findById(link.userId) : null;
      const off = link !== null && (!link.isEnabled || isExpired(link.expiresAt, clock.now()));
      return {
        ...base,
        state: link === null ? "deleted" : off ? "offline" : "online",
        owner: ownerOf(owner),
        destinations: link ? destinationsOf(link) : [],
        page: null,
      };
    }
    const [profile, owner] = await Promise.all([
      bio.findProfileByUserId(entry.target.id),
      users.findById(entry.target.id),
    ]);
    const online = profile?.isPublished === true && owner?.banned !== true;
    return {
      ...base,
      label: profile?.handle ?? entry.label,
      state: profile === null ? "deleted" : online ? "online" : "offline",
      owner: ownerOf(owner),
      destinations: [],
      page: profile ? { displayName: profile.displayName, bio: profile.bio } : null,
    };
  }
}

function pageTarget(profile: BioProfile): { target: ReportTarget; label: string } {
  return { target: { type: "bio_page", id: profile.userId }, label: profile.handle };
}

function ownerOf(user: UserSummary | null): ReportCaseDto["owner"] {
  return user && { ...user, banned: user.banned === true };
}

function destinationsOf(link: Link): string[] {
  const routed = link.routingRules.flatMap((rule) => [rule.url, ...(rule.variants ?? []).map((v) => v.url)]);
  return [...new Set([link.destinationUrl, ...routed])];
}
