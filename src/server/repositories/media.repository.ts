import type { Media, NewMedia } from "@/server/domain/types";

export interface IMediaRepository {
  create(input: NewMedia): Promise<Media>;
  /** Everything except the bytes. */
  findById(id: string): Promise<Media | null>;
  /** The bytes of one picture. */
  readContent(id: string): Promise<Uint8Array | null>;
  /** Stored bytes: of one workspace, and of the whole instance. */
  usage(workspaceId: string): Promise<{ workspace: number; instance: number }>;
  /** Deletes pictures nothing live uses, created before `before`. Answers how many. */
  deleteUnused(before: Date): Promise<number>;
}
