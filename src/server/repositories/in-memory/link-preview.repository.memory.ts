import type { LinkPreview } from "@/server/domain/types";
import type { ILinkPreviewRepository, PreviewedLink } from "@/server/repositories/link-preview.repository";
import type { InMemoryLinkRepository } from "./link.repository.memory";

export class InMemoryLinkPreviewRepository implements ILinkPreviewRepository {
  readonly rows = new Map<string, LinkPreview>();

  constructor(private readonly linkRepo: InMemoryLinkRepository) {}

  async find(linkId: string): Promise<LinkPreview | null> {
    const row = this.rows.get(linkId);
    return row ? { ...row } : null;
  }

  async save(preview: LinkPreview): Promise<void> {
    if (this.linkRepo.rows.has(preview.linkId)) this.rows.set(preview.linkId, { ...preview });
  }

  async listDue(now: Date, limit: number): Promise<PreviewedLink[]> {
    return [...this.rows.values()]
      .filter((row) => row.nextCheckAt <= now)
      .sort((a, b) => a.nextCheckAt.getTime() - b.nextCheckAt.getTime())
      .flatMap((row) => {
        const link = this.linkRepo.rows.get(row.linkId);
        if (!link || link.deletedAt || !link.isEnabled || link.passwordHash !== null) return [];
        if (link.expiresAt && link.expiresAt <= now) return [];
        if (link.maxClicks !== null && link.clickCount >= link.maxClicks) return [];
        if (link.previewPage && link.previewPage.warning !== "none") return [];
        const { id, destinationUrl, passwordHash, previewPage } = link;
        return [{ id, destinationUrl, passwordHash, previewPage }];
      })
      .slice(0, limit);
  }
}
