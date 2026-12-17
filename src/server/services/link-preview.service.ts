import { RATE_LIMITS } from "@/lib/constants";
import type { Logger } from "@/lib/logger";
import type { Actor, LinkPreview } from "@/server/domain/types";
import { mayDescribeDestination } from "@/server/lib/share-privacy";
import type { Clock } from "@/server/ports/clock";
import type { PageRead, PageReader } from "@/server/ports/page-reader";
import type { ILinkPreviewRepository, PreviewedLink } from "@/server/repositories/link-preview.repository";
import type { ILinkRepository } from "@/server/repositories/link.repository";
import type { AbuseService } from "./abuse.service";
import { requireLinkWriter } from "./authorization";
import type { LinkService } from "./link.service";

/** What the link form shows about the page behind a link. */
export interface DestinationPreviewDto {
  /** The address this describes. */
  url: string;
  /** `false` when the page could not be read. */
  reached: boolean;
  title: string | null;
  description: string | null;
  imageUrl: string | null;
}

export interface LinkPreviewServiceDeps {
  previews: ILinkPreviewRepository;
  reader: PageReader;
  links: Pick<LinkService, "getOwned">;
  linkRepo: Pick<ILinkRepository, "findById">;
  abuse: Pick<AbuseService, "assertDestinationAllowed" | "enforceRateLimit">;
  clock: Clock;
  logger: Logger;
  /** `DESTINATION_PREVIEWS`: whether this instance reads the pages behind links at all. */
  enabled: boolean;
  /** How long an app that asks for a preview may wait for a page nobody has read yet. */
  patienceMs?: number;
  batchSize?: number;
}

const HOUR_MS = 3_600_000;
/** Titles and pictures change rarely. */
const REFRESH_MS = 7 * 24 * HOUR_MS;
/** After the first, second, third … failure in a row. */
const RETRY_MS = [HOUR_MS, 6 * HOUR_MS, 24 * HOUR_MS, REFRESH_MS];
const PATIENCE_MS = 2500;
const BATCH = 50;
/** The form reads a page while someone types its address; saving the link a moment later needs it again. */
const MEMORY_MS = 10 * 60_000;
const MEMORY_SIZE = 200;

/**
 * Gives short links the title, text and picture of the page they lead to. Pages are read after a link is made or
 * changed, when an app asks about a link nobody has read yet, and again every week. Which addresses may be contacted
 * is decided by the {@link PageReader}, not here.
 */
export class LinkPreviewService {
  private readonly running = new Map<string, Promise<LinkPreview | null>>();
  private readonly memory = new Map<string, { at: number; read: PageRead }>();

  constructor(private readonly deps: LinkPreviewServiceDeps) {}

  isEnabled(): boolean {
    return this.deps.enabled;
  }

  /** What is already known about the page behind a link, without asking the website. */
  async known(link: PreviewedLink): Promise<LinkPreview | null> {
    if (!this.deps.enabled || !mayDescribeDestination(link)) return null;
    const stored = await this.deps.previews.find(link.id);
    return stored?.url === link.destinationUrl ? stored : null;
  }

  /** For an app that asks what a link is about. Answers at once when the page was read before, and never throws. */
  async forApps(link: PreviewedLink): Promise<LinkPreview | null> {
    if (!this.deps.enabled || !mayDescribeDestination(link)) return null;
    try {
      const stored = await this.deps.previews.find(link.id);
      if (stored?.url === link.destinationUrl) {
        if (stored.nextCheckAt <= this.deps.clock.now()) void this.refresh(link);
        return stored;
      }
    } catch (error) {
      this.deps.logger.warn({ err: error, linkId: link.id }, "Link preview could not be looked up");
      return null;
    }
    // Apps keep the first answer they get, so a link nobody has read yet is worth a short wait. A page that takes
    // longer is still stored, for the next one who asks.
    let timer: NodeJS.Timeout | undefined;
    const patience = new Promise<null>((resolve) => {
      timer = setTimeout(() => resolve(null), this.deps.patienceMs ?? PATIENCE_MS);
    });
    try {
      return await Promise.race([this.refresh(link), patience]);
    } finally {
      clearTimeout(timer);
    }
  }

  /** After a link was made or changed: reads its page unless that is already known. Never throws. */
  async keepUp(linkId: string): Promise<void> {
    if (!this.deps.enabled) return;
    try {
      const link = await this.deps.linkRepo.findById(linkId);
      if (!link || !mayDescribeDestination(link)) return;
      const stored = await this.deps.previews.find(linkId);
      if (stored?.url === link.destinationUrl && stored.failures === 0) return;
      await this.refresh(link);
    } catch (error) {
      this.deps.logger.warn({ err: error, linkId }, "Link preview could not be looked up");
    }
  }

  /** One scheduler pass over the previews that are a week old or failed a while ago. One page at a time. */
  async runDue(): Promise<string> {
    const due = await this.deps.previews.listDue(this.deps.clock.now(), this.deps.batchSize ?? BATCH);
    let failed = 0;
    for (const link of due) {
      const preview = await this.refresh(link);
      if (!preview || preview.failures > 0) failed++;
    }
    return `read ${due.length} pages, ${failed} without an answer`;
  }

  /** What is known about a saved link's page, for the form. */
  async stored(actor: Actor, linkId: string): Promise<DestinationPreviewDto | null> {
    const link = await this.deps.links.getOwned(actor, linkId, "link:read");
    if (!this.deps.enabled) return null;
    const preview = await this.deps.previews.find(link.id);
    return preview?.url === link.destinationUrl ? toDto(preview) : null;
  }

  /**
   * Reads an address someone typed in the form. With `linkId` the result is also kept for that link, if it still leads
   * there. `again` asks the website even when it was read a moment ago (the "Refresh" button).
   */
  async look(
    actor: Actor,
    input: { url: string; linkId?: string; again?: boolean },
  ): Promise<DestinationPreviewDto | null> {
    const user = requireLinkWriter(actor);
    if (!this.deps.enabled) return null;
    await this.deps.abuse.enforceRateLimit(`preview:read:${user.userId}`, RATE_LIMITS.destinationPreview);
    const url = input.url.trim();
    if (input.linkId) {
      const link = await this.deps.links.getOwned(actor, input.linkId);
      if (link.destinationUrl === url && mayDescribeDestination(link)) {
        const preview = await this.refresh(link, input.again);
        return preview ? toDto(preview) : null;
      }
    }
    await this.deps.abuse.assertDestinationAllowed(url);
    const read = await this.page(url, input.again);
    const { title, description, imageUrl } = read.ok ? read.meta : NOTHING;
    return { url, reached: read.ok, title, description, imageUrl };
  }

  /** Reads and stores. Several requests for the same page share one read. Never throws. */
  private refresh(link: PreviewedLink, again = false): Promise<LinkPreview | null> {
    const key = `${link.id} ${link.destinationUrl}`;
    const busy = this.running.get(key);
    if (busy) return busy;
    const task = this.readAndSave(link, again)
      .catch((error: unknown) => {
        this.deps.logger.warn({ err: error, linkId: link.id }, "Link preview could not be saved");
        return null;
      })
      .finally(() => this.running.delete(key));
    this.running.set(key, task);
    return task;
  }

  private async readAndSave(link: PreviewedLink, again: boolean): Promise<LinkPreview> {
    const url = link.destinationUrl;
    const read = await this.page(url, again);
    const checkedAt = this.deps.clock.now();
    const base = { linkId: link.id, url, checkedAt };
    let preview: LinkPreview;
    if (read.ok) {
      preview = {
        ...base,
        ...read.meta,
        failures: 0,
        nextCheckAt: new Date(checkedAt.getTime() + REFRESH_MS),
      };
    } else {
      // One bad answer does not undo what the same page said before.
      const before = await this.deps.previews.find(link.id);
      const same = before?.url === url ? before : null;
      const failures = (same?.failures ?? 0) + 1;
      const wait = RETRY_MS[Math.min(failures, RETRY_MS.length) - 1] ?? REFRESH_MS;
      const { title, description, imageUrl, imageWidth, imageHeight } = same ?? NOTHING;
      preview = {
        ...base,
        title,
        description,
        imageUrl,
        imageWidth,
        imageHeight,
        failures,
        nextCheckAt: new Date(checkedAt.getTime() + wait),
      };
    }
    await this.deps.previews.save(preview);
    return preview;
  }

  private async page(url: string, again = false): Promise<PageRead> {
    const now = this.deps.clock.now().getTime();
    const known = this.memory.get(url);
    if (known && !again && now - known.at < MEMORY_MS) return known.read;
    const read = await this.deps.reader.read(url);
    this.memory.delete(url);
    if (read.ok) this.memory.set(url, { at: now, read });
    if (this.memory.size > MEMORY_SIZE) {
      const oldest = this.memory.keys().next().value;
      if (oldest !== undefined) this.memory.delete(oldest);
    }
    return read;
  }
}

const NOTHING = { title: null, description: null, imageUrl: null, imageWidth: null, imageHeight: null };

function toDto(preview: LinkPreview): DestinationPreviewDto {
  const { url, failures, title, description, imageUrl } = preview;
  return { url, reached: failures === 0, title, description, imageUrl };
}
