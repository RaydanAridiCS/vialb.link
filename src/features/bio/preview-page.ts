import { toPublicBlock } from "@/lib/bio-blocks";
import type { BioBlockDto, BioPageDto, BioProfileDto } from "@/server/services/bio.service";

/** The blocks that are on the page right now, as visitors see them, with links that lead nowhere. */
export function previewBlocks(
  blocks: readonly BioBlockDto[],
  page: Pick<BioPageDto, "handle" | "displayName">,
): BioPageDto["blocks"] {
  return blocks
    .filter((block) => block.state === "live")
    .flatMap((block) => toPublicBlock({ ...block, imageUrl: block.thumbnail?.url ?? null }, "#", page) ?? []);
}

/** The owner's saved page, published or not. */
export function previewPage(profile: BioProfileDto, blocks: readonly BioBlockDto[]): BioPageDto {
  return {
    handle: profile.handle,
    displayName: profile.displayName,
    bio: profile.bio,
    avatarUrl: profile.avatar?.url ?? profile.avatarUrl,
    backgroundUrl: profile.background?.url ?? null,
    theme: profile.theme,
    style: profile.style,
    socials: profile.socials,
    showBadge: profile.showBadge,
    blocks: previewBlocks(blocks, profile),
  };
}
