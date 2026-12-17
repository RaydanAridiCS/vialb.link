import type { Link, LinkPreview } from "@/server/domain/types";

/** What reading a link's destination needs to know about the link. */
export type PreviewedLink = Pick<Link, "id" | "destinationUrl" | "passwordHash" | "previewPage">;

export interface ILinkPreviewRepository {
  find(linkId: string): Promise<LinkPreview | null>;
  /** Inserts or replaces the whole row. Does nothing when the link is gone. */
  save(preview: LinkPreview): Promise<void>;
  /**
   * Links whose preview should be read again: live, without a password or a content warning, and past `nextCheckAt`.
   * Oldest first. Links nobody has read yet are not included.
   */
  listDue(now: Date, limit: number): Promise<PreviewedLink[]>;
}
