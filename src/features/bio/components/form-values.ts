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
  seoTitle: string;
  seoDescription: string;
  noindex: boolean;
  /** The link block everyone is sent to, or `null` for showing the page. */
  redirectBlockId: string | null;
}

/** Saved socials are stored as URLs; show addresses and numbers without their prefix. */
export function socialValue(social: SocialLink): string {
  return social.url.replace(/^(mailto|tel):/, "");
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
    seoTitle: profile.seoTitle ?? "",
    seoDescription: profile.seoDescription ?? "",
    noindex: profile.noindex,
    redirectBlockId: profile.redirectBlockId,
  };
}

export const BIO_TABS = ["content", "design", "insights", "audience", "settings"] as const;
export type BioTab = (typeof BIO_TABS)[number];
/** Loaded from the server each time they are opened; the others are part of the form. */
export const SERVER_TABS: readonly BioTab[] = ["insights", "audience"];
export const BIO_TAB_LABELS: Record<BioTab, string> = {
  content: "Content",
  design: "Design",
  insights: "Insights",
  audience: "Audience",
  settings: "Settings",
};

/** Where a field with a problem can be found. */
export function tabOf(field: string): BioTab {
  const [name] = field.split(".");
  if (name === "style" || name === "theme" || name === "background") return "design";
  if (["displayName", "bio", "avatar", "avatarUrl", "socials"].includes(name ?? "")) return "content";
  return "settings";
}
