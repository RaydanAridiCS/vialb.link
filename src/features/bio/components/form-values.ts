import type { UploadedImage } from "@/components/image-upload";
import type { SocialLink, SocialPlatform } from "@/lib/bio";
import type { BioStyle } from "@/lib/bio-style";
import type { PaletteKey } from "@/lib/palettes";
import type { BioProfileDto } from "@/server/services/bio.service";

/** Everything the "Save changes" button saves. Links and content, and publishing, save on their own. */
export interface BioFormValues {
  handle: string;
  displayName: string;
  bio: string;
  avatarUrl: string;
  avatar: UploadedImage | null;
  background: UploadedImage | null;
  theme: PaletteKey;
  style: BioStyle;
  socials: { platform: SocialPlatform; value: string }[];
  showBadge: boolean;
}

/** Saved socials are stored as URLs; show an email without its mailto: prefix. */
function socialValue(social: SocialLink): string {
  return social.platform === "email" ? social.url.replace(/^mailto:/, "") : social.url;
}

export function valuesFrom(profile: BioProfileDto): BioFormValues {
  return {
    handle: profile.handle,
    displayName: profile.displayName ?? "",
    bio: profile.bio ?? "",
    avatarUrl: profile.avatarUrl ?? "",
    avatar: profile.avatar,
    background: profile.background,
    theme: profile.theme,
    style: profile.style,
    socials: profile.socials.map((s) => ({ platform: s.platform, value: socialValue(s) })),
    showBadge: profile.showBadge,
  };
}

export const BIO_TABS = ["content", "design", "settings"] as const;
export type BioTab = (typeof BIO_TABS)[number];
export const BIO_TAB_LABELS: Record<BioTab, string> = {
  content: "Content",
  design: "Design",
  settings: "Settings",
};

/** Where a field with a problem can be found. */
export function tabOf(field: string): BioTab {
  const [name] = field.split(".");
  if (name === "style" || name === "theme" || name === "background") return "design";
  if (name === "handle" || name === "showBadge") return "settings";
  return "content";
}
