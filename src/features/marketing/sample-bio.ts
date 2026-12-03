import { DEFAULT_BIO_STYLE } from "@/lib/bio-style";
import type { BioPageDto } from "@/server/services/bio.service";

/** An invented person, used to show what a bio page looks like on the landing page. */
export const SAMPLE_BIO_PAGE: BioPageDto = {
  handle: "maya",
  displayName: "Maya Haddad",
  bio: "Stoneware made in small batches.\nNew pieces on the first of the month.",
  avatarUrl: null,
  backgroundUrl: null,
  theme: "forest",
  style: DEFAULT_BIO_STYLE,
  socials: [
    { platform: "instagram", url: "https://instagram.com/example" },
    { platform: "tiktok", url: "https://www.tiktok.com/@example" },
    { platform: "email", url: "mailto:hello@example.com" },
  ],
  showBadge: false,
  blocks: ["Shop the new batch", "Book a wheel class", "How to look after stoneware", "Stockists"].map(
    (label) => ({
      kind: "link" as const,
      id: label,
      label,
      href: "#",
      layout: "classic" as const,
      highlight: false,
      imageUrl: null,
    }),
  ),
};
