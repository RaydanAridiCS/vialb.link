import type { BioBlock, BioBlockPatch, BioProfile, NewBioBlock, NewBioProfile } from "@/server/domain/types";

export interface IBioRepository {
  findProfileByUserId(userId: string): Promise<BioProfile | null>;
  /** Exact match on the stored (lowercase) handle. */
  findProfileByHandle(handle: string): Promise<BioProfile | null>;
  /** Creates or replaces the user's profile. Throws `UniqueViolationError` when another user has the handle. */
  saveProfile(profile: NewBioProfile): Promise<BioProfile>;
  /** `null` when the user has no page. */
  setPublished(userId: string, isPublished: boolean): Promise<BioProfile | null>;
  /**
   * Pages for search engines, newest change first: published, not hidden from search, with something on them, and not
   * sending visitors straight on. Pages of banned people are left out.
   */
  listIndexable(limit: number): Promise<{ handle: string; updatedAt: Date }[]>;
  /** Removes the profile and returns the blocks that went with it (the caller deletes their links). */
  deleteProfile(userId: string): Promise<BioBlock[]>;
  /** The user's blocks in display order. */
  listBlocks(userId: string): Promise<BioBlock[]>;
  findBlock(id: string): Promise<BioBlock | null>;
  addBlock(input: NewBioBlock): Promise<BioBlock>;
  updateBlock(id: string, patch: BioBlockPatch): Promise<BioBlock | null>;
  deleteBlock(id: string): Promise<void>;
  /** Rewrites positions so `orderedIds` (all of the user's blocks) appear in that order. */
  reorderBlocks(userId: string, orderedIds: readonly string[]): Promise<void>;
}
