import { v7 as uuidv7 } from "uuid";
import type { Media, NewMedia } from "@/server/domain/types";
import type { IMediaRepository } from "@/server/repositories/media.repository";

export class InMemoryMediaRepository implements IMediaRepository {
  readonly rows = new Map<string, Media & { data: Uint8Array }>();

  constructor(private readonly now: () => Date = () => new Date()) {}

  async create({ data, ...input }: NewMedia): Promise<Media> {
    const meta: Media = { ...input, id: uuidv7(), createdAt: this.now() };
    this.rows.set(meta.id, { ...meta, data });
    return { ...meta };
  }

  async findById(id: string): Promise<Media | null> {
    const row = this.rows.get(id);
    if (!row) return null;
    const { data: _data, ...meta } = row;
    return meta;
  }

  async readContent(id: string): Promise<Uint8Array | null> {
    return this.rows.get(id)?.data ?? null;
  }

  async usage(workspaceId: string) {
    const rows = [...this.rows.values()];
    const sum = (list: typeof rows) => list.reduce((total, row) => total + row.byteSize, 0);
    return { workspace: sum(rows.filter((r) => r.workspaceId === workspaceId)), instance: sum(rows) };
  }
}
