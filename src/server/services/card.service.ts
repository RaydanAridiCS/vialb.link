import { bioCardSvg, bioCardVersion } from "@/lib/bio-card";
import { resolveLook } from "@/lib/bio-style";
import { mediaIdOf } from "@/lib/media";
import { linkCardSvg, linkCardVersion } from "@/lib/share-card";
import { cardVersion, composeCardSvg, parseCardDesign, type CardDesign } from "@/lib/social-card";
import { flatPng } from "@/server/lib/png";
import { linkCardTextOf } from "@/server/lib/share-text";
import type { Clock } from "@/server/ports/clock";
import type { ILinkRepository } from "@/server/repositories/link.repository";
import type { BioPageDto } from "./bio.service";
import { linkBaseUrl, type DomainService } from "./domain.service";
import { linkStatus } from "./dto";
import type { LinkPreviewService } from "./link-preview.service";
import type { MediaService } from "./media.service";

export interface CardImage {
  body: Uint8Array;
  contentType: string;
  /** Suggested file name for downloads. */
  filename: string;
}

const CACHE_SIZE = 200;

export interface CardServiceDeps {
  linkRepo: ILinkRepository;
  siteUrl: string;
  clock: Clock;
  previews?: Pick<LinkPreviewService, "known">;
  media?: Pick<MediaService, "open">;
  /** Names custom domains, so a link's picture shows the address people really share. */
  domains?: Pick<DomainService, "hostnames">;
}

/**
 * Draws the pictures this app serves for links and bio pages, as PNG files. A link's picture is the card its owner
 * designed, or else a plain one with the title that previews already show, so it reveals nothing new. Pictures are
 * cached by what is on them, so each one is drawn once.
 */
export class CardService {
  private readonly cache = new Map<string, Uint8Array>();

  constructor(private readonly deps: CardServiceDeps) {}

  /** The picture for a short code, or `null` when the link is not live (disabled, expired, used up). */
  async forCode(code: string): Promise<CardImage | null> {
    const link = await this.deps.linkRepo.findByCode(code);
    if (!link || linkStatus(link, this.deps.clock.now()) !== "active") return null;

    const filename = `${link.code}-card.png`;
    // Rows are validated on the way in, but never trust stored JSON blindly when drawing from it.
    const parsed = link.cardDesign ? parseCardDesign(link.cardDesign) : null;
    if (parsed?.ok) {
      return { body: await this.render(link.id, parsed.design), contentType: "image/png", filename };
    }
    const [known, baseUrl] = await Promise.all([
      this.deps.previews?.known(link),
      linkBaseUrl(this.deps.domains, this.deps.siteUrl, link),
    ]);
    const text = linkCardTextOf(link, known ?? null, baseUrl);
    const body = await this.keep(`${link.id}:${linkCardVersion(text)}`, () => flatPng(linkCardSvg(text)));
    return { body, contentType: "image/png", filename };
  }

  /** What a bio page looks like when its address is shared: its picture, name and bio, in the page's own look. */
  async forBioPage(page: Omit<BioPageDto, "blocks" | "socials" | "showBadge">): Promise<CardImage> {
    const body = await this.keep(`@${page.handle}:${bioCardVersion(page)}`, async () => {
      const hero = page.style.header === "hero";
      const [picture, background] = await Promise.all([
        this.embed(page.avatarUrl, hero ? { width: 500, height: 630 } : { width: 270, height: 270 }),
        this.embed(page.backgroundUrl, { width: 1200, height: 630 }),
      ]);
      const svg = bioCardSvg({
        name: page.displayName ?? `@${page.handle}`,
        bio: page.bio,
        address: `${new URL(this.deps.siteUrl).host}/@${page.handle}`,
        look: resolveLook(page.theme, page.style, background !== null),
        picture,
        background,
      });
      return flatPng(svg);
    });
    return { body, contentType: "image/png", filename: `${page.handle}-card.png` };
  }

  /**
   * An uploaded picture as a `data:` address an SVG can show. Pictures that live on another website are left out: this
   * server does not fetch them, so the card shows the first letter instead.
   */
  private async embed(url: string | null, size: { width: number; height: number }): Promise<string | null> {
    const id = url === null ? null : mediaIdOf(url);
    if (id === null || !this.deps.media) return null;
    try {
      const { data } = await this.deps.media.open(id);
      const { default: sharp } = await import("sharp");
      const png = await sharp(data)
        .resize({ ...size, fit: "cover" })
        .png()
        .toBuffer();
      return `data:image/png;base64,${png.toString("base64")}`;
    } catch {
      // A removed or unreadable picture must not take the whole card away.
      return null;
    }
  }

  private render(owner: string, design: CardDesign): Promise<Uint8Array> {
    const host = new URL(this.deps.siteUrl).host;
    return this.keep(`${owner}:${cardVersion(design)}`, async () => {
      const { default: sharp } = await import("sharp");
      const svg = Buffer.from(composeCardSvg(design, host));
      return new Uint8Array(await sharp(svg).png({ compressionLevel: 9 }).toBuffer());
    });
  }

  private async keep(key: string, draw: () => Promise<Uint8Array>): Promise<Uint8Array> {
    let body = this.cache.get(key);
    if (body) {
      // Refresh recency so the busiest cards are the last to be evicted.
      this.cache.delete(key);
    } else {
      body = await draw();
      if (this.cache.size >= CACHE_SIZE) {
        const oldest = this.cache.keys().next().value;
        if (oldest !== undefined) this.cache.delete(oldest);
      }
    }
    this.cache.set(key, body);
    return body;
  }
}
