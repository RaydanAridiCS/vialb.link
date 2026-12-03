import { z } from "zod";
import { signupConsent } from "@/lib/bio-blocks";
import { LIMITS, RATE_LIMITS } from "@/lib/constants";
import { csvRow } from "@/lib/csv";
import type { Actor } from "@/server/domain/types";
import { NotFoundError, ValidationError } from "@/server/errors";
import type { Clock } from "@/server/ports/clock";
import type { IBioRepository } from "@/server/repositories/bio.repository";
import type { IBioSubscriberRepository } from "@/server/repositories/bio-subscriber.repository";
import type { AbuseService } from "./abuse.service";
import { requireUser } from "./authorization";
import type { BioService } from "./bio.service";

export const SUBSCRIBERS_PAGE_SIZE = 50;

export interface SignUpCommand {
  handle: string;
  blockId: string;
  email: string;
  consent: boolean;
  /** A field people cannot see. Whatever fills it in is not a person. */
  website: string;
  captchaToken?: string;
  ip: string | null;
}

export interface AudienceDto {
  items: { id: string; email: string; createdAt: string }[];
  /** Addresses that match the search; `all` ignores it. */
  total: number;
  all: number;
  page: number;
  pages: number;
  query: string;
}

export interface BioAudienceServiceDeps {
  bio: IBioRepository;
  pages: Pick<BioService, "getPublic">;
  subscribers: IBioSubscriberRepository;
  abuse: AbuseService;
  clock: Clock;
}

/**
 * The email sign-up on bio pages. Vialb only keeps the list for the page's owner: it sends these addresses nothing,
 * not even a confirmation, so they are unconfirmed and shown as such.
 */
export class BioAudienceService {
  constructor(private readonly deps: BioAudienceServiceDeps) {}

  /** Resolves the same way for a new and a known address, so nobody can find out who is on a list. */
  async signUp(cmd: SignUpCommand): Promise<void> {
    if (cmd.website) return;
    const { abuse, subscribers } = this.deps;
    const email = z.email().max(254).safeParse(cmd.email.trim().toLowerCase());
    if (!email.success) throw new ValidationError("Enter a valid email address", { field: "email" });
    if (!cmd.consent) throw new ValidationError("Tick the box to agree first", { field: "consent" });
    await abuse.enforceRateLimit(`bio:signup:ip:${cmd.ip ?? "unknown"}`, RATE_LIMITS.bioSignupIp);
    await abuse.assertCaptcha(cmd.captchaToken, cmd.ip);

    const page = await this.deps.pages.getPublic(cmd.handle);
    const block = page?.blocks.find((b) => b.id === cmd.blockId && b.kind === "signup");
    const profile = page && block ? await this.deps.bio.findProfileByHandle(page.handle) : null;
    if (!page || !profile) throw new NotFoundError("This form is no longer here. Reload the page.");
    await abuse.enforceRateLimit(`bio:signup:page:${profile.userId}`, RATE_LIMITS.bioSignupPage);
    if ((await subscribers.count(profile.userId)) >= LIMITS.bioSubscribersMax) {
      throw new ValidationError("This list is full right now");
    }
    await subscribers.add({
      userId: profile.userId,
      email: email.data,
      consentText: signupConsent(page),
      createdAt: this.deps.clock.now(),
    });
  }

  async list(actor: Actor, input: { page?: number; query?: string } = {}): Promise<AudienceDto> {
    const { userId } = requireUser(actor);
    const query = (input.query ?? "").trim().toLowerCase().slice(0, 254);
    const page = Math.max(1, Math.floor(input.page || 1));
    const [{ items, total }, all] = await Promise.all([
      this.deps.subscribers.list(userId, {
        query,
        offset: (page - 1) * SUBSCRIBERS_PAGE_SIZE,
        limit: SUBSCRIBERS_PAGE_SIZE,
      }),
      this.deps.subscribers.count(userId),
    ]);
    return {
      items: items.map((s) => ({ id: s.id, email: s.email, createdAt: s.createdAt.toISOString() })),
      total,
      all,
      page,
      pages: Math.max(1, Math.ceil(total / SUBSCRIBERS_PAGE_SIZE)),
      query,
    };
  }

  async remove(actor: Actor, id: string): Promise<void> {
    await this.deps.subscribers.remove(requireUser(actor).userId, id);
  }

  /** The whole list, with when and to what each person agreed. */
  async exportCsv(actor: Actor): Promise<string> {
    return [
      csvRow(["email", "signed_up_at", "agreed_to"]),
      ...(await this.exportForUser(actor)).map((s) => csvRow([s.email, s.signedUpAt, s.agreedTo])),
    ].join("");
  }

  async exportForUser(actor: Actor): Promise<{ email: string; signedUpAt: Date; agreedTo: string }[]> {
    const { items } = await this.deps.subscribers.list(requireUser(actor).userId, {
      query: "",
      offset: 0,
      limit: LIMITS.bioSubscribersMax,
    });
    return items.map((s) => ({ email: s.email, signedUpAt: s.createdAt, agreedTo: s.consentText }));
  }
}
