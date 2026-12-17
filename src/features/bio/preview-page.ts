import { toPublicBlock } from "@/lib/bio-blocks";
import { DEFAULT_BIO_STYLE } from "@/lib/bio-style";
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

/** What a page could be before there is one, with the person's own name on it. */
export function examplePage(
  page: Partial<Pick<BioPageDto, "handle" | "displayName" | "theme" | "style">>,
): BioPageDto {
  return {
    handle: page.handle || "yourname",
    displayName: page.displayName || "Your name",
    bio: "A line about what you do.",
    avatarUrl: null,
    backgroundUrl: null,
    theme: page.theme ?? "paper",
    style: page.style ?? DEFAULT_BIO_STYLE,
    socials: [],
    showBadge: false,
    blocks: ["Your latest work", "Where to buy it", "Say hello"].map((label) => ({
      kind: "link" as const,
      id: label,
      label,
      href: "#",
      layout: "classic" as const,
      highlight: false,
      imageUrl: null,
    })),
  };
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
