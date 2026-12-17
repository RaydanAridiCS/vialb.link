import type { PaletteKey } from "@/lib/palettes";
import { linkCardSvg, linkCardVersion } from "@/lib/share-card";
import { cardVersion, composeCardSvg, parseCardDesign, type CardDesign } from "@/lib/social-card";
import { linkCardTextOf } from "@/server/lib/share-text";
import type { Clock } from "@/server/ports/clock";
import type { ILinkRepository } from "@/server/repositories/link.repository";
import { linkStatus } from "./dto";
import type { LinkPreviewService } from "./link-preview.service";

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
    const text = linkCardTextOf(link, (await this.deps.previews?.known(link)) ?? null, this.deps.siteUrl);
    const body = await this.draw(`${link.id}:${linkCardVersion(text)}`, () => linkCardSvg(text));
    return { body, contentType: "image/png", filename };
  }

  /** What a bio page looks like when its address is shared: the name and the bio, in the page's palette. */
  async forBioPage(page: {
    handle: string;
    displayName: string | null;
    bio: string | null;
    theme: PaletteKey;
  }): Promise<CardImage> {
    const body = await this.render(`@${page.handle}`, {
      template: "plain",
      palette: page.theme,
      headline: page.displayName ?? `@${page.handle}`,
      subline: page.bio?.replace(/\s+/g, " ") ?? "",
      showHost: true,
    });
    return { body, contentType: "image/png", filename: `${page.handle}-card.png` };
  }

  private render(owner: string, design: CardDesign): Promise<Uint8Array> {
    const host = new URL(this.deps.siteUrl).host;
    return this.draw(`${owner}:${cardVersion(design)}`, () => composeCardSvg(design, host));
  }

  private async draw(key: string, compose: () => string): Promise<Uint8Array> {
    let body = this.cache.get(key);
    if (body) {
      // Refresh recency so the busiest cards are the last to be evicted.
      this.cache.delete(key);
    } else {
      // sharp (native) is only loaded once a card is actually requested.
      const { default: sharp } = await import("sharp");
      body = new Uint8Array(await sharp(Buffer.from(compose())).png({ compressionLevel: 9 }).toBuffer());
      if (this.cache.size >= CACHE_SIZE) {
        const oldest = this.cache.keys().next().value;
        if (oldest !== undefined) this.cache.delete(oldest);
      }
    }
    this.cache.set(key, body);
    return body;
  }
}
