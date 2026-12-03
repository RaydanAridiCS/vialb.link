import { LIMITS, RATE_LIMITS } from "@/lib/constants";
import { mediaUrl, type MediaPurpose } from "@/lib/media";
import type { Actor, Media } from "@/server/domain/types";
import { NotFoundError, ValidationError } from "@/server/errors";
import { sha256Hex } from "@/server/lib/hashing";
import type { Clock } from "@/server/ports/clock";
import type { ImageProcessor } from "@/server/ports/image-processor";
import type { IMediaRepository } from "@/server/repositories/media.repository";
import type { IUserRepository } from "@/server/repositories/user.repository";
import type { AbuseService } from "./abuse.service";
import { requireLinkWriter, requireUser } from "./authorization";

/** A picture is kept this long before anything uses it, so a half-finished form does not lose it. */
const UNUSED_KEEP_MS = 24 * 3_600_000;

export interface MediaServiceDeps {
  media: IMediaRepository;
  users: IUserRepository;
  images: ImageProcessor;
  abuse: AbuseService;
  clock: Clock;
  /** Bio pages are personal, so their pictures live in the person's own workspace whichever one they are showing. */
  personalWorkspaceId: (userId: string) => Promise<string>;
}

export interface MediaDto {
  id: string;
  url: string;
  width: number;
  height: number;
}

export interface MediaContent {
  media: Media;
  data: Uint8Array;
}

export class MediaService {
  constructor(private readonly deps: MediaServiceDeps) {}

  async upload(actor: Actor, purpose: MediaPurpose, file: Uint8Array): Promise<MediaDto> {
    // Pictures for links follow the link rules (editors and above, in the workspace being shown).
    const user = purpose === "preview" ? requireLinkWriter(actor) : requireUser(actor);
    if (file.byteLength === 0) throw new ValidationError("Choose a picture to upload", { field: "file" });
    if (file.byteLength > LIMITS.mediaUploadMaxBytes) throw tooBig();
    await this.deps.abuse.enforceRateLimit(`media:${user.userId}`, RATE_LIMITS.mediaUpload);

    const workspaceId =
      purpose === "preview" ? user.workspace.id : await this.deps.personalWorkspaceId(user.userId);
    // Checked before the work and again after it. Uploads racing each other can overshoot by a few files, which the
    // rate limit keeps small.
    await this.assertRoom(workspaceId, 0);
    const image = await this.deps.images.process(file, purpose);
    await this.assertRoom(workspaceId, image.data.byteLength);

    const media = await this.deps.media.create({
      workspaceId,
      createdBy: user.userId,
      purpose,
      contentType: image.contentType,
      width: image.width,
      height: image.height,
      byteSize: image.data.byteLength,
      contentHash: sha256Hex(image.data),
      data: image.data,
    });
    return toMediaDto(media);
  }

  /** A picture for anyone who has its address. Pictures of banned people are gone. */
  async open(id: string): Promise<MediaContent> {
    const media = await this.deps.media.findById(id);
    if (!media) throw new NotFoundError("Picture not found");
    if (media.createdBy) {
      const owner = await this.deps.users.findById(media.createdBy);
      if (owner?.banned) throw new NotFoundError("Picture not found");
    }
    const data = await this.deps.media.readContent(id);
    if (!data) throw new NotFoundError("Picture not found");
    return { media, data };
  }

  /** Daily job: removes pictures that were replaced, or uploaded and never saved. */
  async cleanUp(): Promise<string> {
    const before = new Date(this.deps.clock.now().getTime() - UNUSED_KEEP_MS);
    return `deleted ${await this.deps.media.deleteUnused(before)} unused pictures`;
  }

  private async assertRoom(workspaceId: string, extra: number): Promise<void> {
    const used = await this.deps.media.usage(workspaceId);
    if (used.workspace + extra > LIMITS.mediaWorkspaceMaxBytes) {
      throw new ValidationError(
        `This workspace has used its ${LIMITS.mediaWorkspaceMaxBytes / 1024 / 1024} MB for pictures. Remove some first; the space is freed within a day.`,
        { field: "file" },
      );
    }
    if (used.instance + extra > LIMITS.mediaInstanceMaxBytes) {
      throw new ValidationError("This site has no room left for pictures. Please tell its administrator.", {
        field: "file",
      });
    }
  }
}

export function tooBig(): ValidationError {
  return new ValidationError(`Pictures can be at most ${LIMITS.mediaUploadMaxBytes / 1024 / 1024} MB`, {
    field: "file",
  });
}

export function toMediaDto(media: Pick<Media, "id" | "width" | "height">): MediaDto {
  return { id: media.id, url: mediaUrl(media.id), width: media.width, height: media.height };
}
