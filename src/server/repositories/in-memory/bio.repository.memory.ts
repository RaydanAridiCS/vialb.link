import { v7 as uuidv7 } from "uuid";
import type { BioBlock, BioBlockPatch, BioProfile, NewBioBlock, NewBioProfile } from "@/server/domain/types";
import { UniqueViolationError } from "@/server/errors";
import type { IBioRepository } from "@/server/repositories/bio.repository";

/** In-memory fake for unit tests. Mirrors the Drizzle semantics, not its performance. */
export class InMemoryBioRepository implements IBioRepository {
  readonly profiles = new Map<string, BioProfile>();
  readonly buttons = new Map<string, BioBlock>();

  constructor(private readonly now: () => Date = () => new Date()) {}

  async findProfileByUserId(userId: string): Promise<BioProfile | null> {
    const row = this.profiles.get(userId);
    return row ? { ...row, socials: [...row.socials] } : null;
  }

  async findProfileByHandle(handle: string): Promise<BioProfile | null> {
    for (const row of this.profiles.values()) {
      if (row.handle === handle) return { ...row, socials: [...row.socials] };
    }
    return null;
  }

  async saveProfile(profile: NewBioProfile): Promise<BioProfile> {
    for (const row of this.profiles.values()) {
      if (row.handle === profile.handle && row.userId !== profile.userId) {
        throw new UniqueViolationError("bio_profiles_handle_unique");
      }
    }
    const existing = this.profiles.get(profile.userId);
    const at = this.now();
    const saved: BioProfile = {
      ...profile,
      socials: [...profile.socials],
      createdAt: existing?.createdAt ?? at,
      updatedAt: at,
    };
    this.profiles.set(profile.userId, saved);
    return { ...saved, socials: [...saved.socials] };
  }

  async setPublished(userId: string, isPublished: boolean): Promise<BioProfile | null> {
    const row = this.profiles.get(userId);
    if (!row) return null;
    row.isPublished = isPublished;
    row.updatedAt = this.now();
    return { ...row, socials: [...row.socials] };
  }

  /** Knows no accounts, so banned people are not left out here (the integration test covers that). */
  async listIndexable(limit: number): Promise<{ handle: string; updatedAt: Date }[]> {
    const buttons = [...this.buttons.values()];
    return [...this.profiles.values()]
      .filter((p) => p.isPublished && !p.noindex && p.redirectBlockId === null)
      .filter((p) => buttons.some((b) => b.userId === p.userId && b.isVisible))
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime() || a.handle.localeCompare(b.handle))
      .slice(0, limit)
      .map(({ handle, updatedAt }) => ({ handle, updatedAt }));
  }

  async deleteProfile(userId: string): Promise<BioBlock[]> {
    const removed = [...this.buttons.values()].filter((b) => b.userId === userId);
    for (const button of removed) this.buttons.delete(button.id);
    this.profiles.delete(userId);
    return removed;
  }

  async listBlocks(userId: string): Promise<BioBlock[]> {
    return [...this.buttons.values()]
      .filter((b) => b.userId === userId)
      .sort((a, b) => a.position - b.position || (a.id < b.id ? -1 : 1))
      .map((b) => ({ ...b }));
  }

  async findBlock(id: string): Promise<BioBlock | null> {
    const row = this.buttons.get(id);
    return row ? { ...row } : null;
  }

  async addBlock(input: NewBioBlock): Promise<BioBlock> {
    if ((input.kind === "link") !== (input.linkId !== null)) throw new Error("bio_buttons_link_check");
    const mine = [...this.buttons.values()].filter((b) => b.userId === input.userId);
    const button: BioBlock = {
      id: uuidv7(),
      content: null,
      layout: "classic",
      highlight: false,
      thumbnailMediaId: null,
      startsAt: null,
      endsAt: null,
      ...input,
      position: mine.reduce((max, b) => Math.max(max, b.position), -1) + 1,
      isVisible: true,
      createdAt: this.now(),
    };
    this.buttons.set(button.id, button);
    return { ...button };
  }

  async updateBlock(id: string, patch: BioBlockPatch): Promise<BioBlock | null> {
    const row = this.buttons.get(id);
    if (!row) return null;
    Object.assign(row, patch);
    return { ...row };
  }

  async deleteBlock(id: string): Promise<void> {
    this.buttons.delete(id);
    for (const profile of this.profiles.values()) {
      if (profile.redirectBlockId === id) profile.redirectBlockId = null;
    }
  }

  async reorderBlocks(userId: string, orderedIds: readonly string[]): Promise<void> {
    for (const [position, id] of orderedIds.entries()) {
      const row = this.buttons.get(id);
      if (row?.userId === userId) row.position = position;
    }
  }
}
