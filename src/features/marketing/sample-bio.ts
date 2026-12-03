import type { BioPageDto } from "@/server/services/bio.service";

/** An invented person, used to show what a bio page looks like on the landing page. */
export const SAMPLE_BIO_PAGE: BioPageDto = {
  handle: "maya",
  displayName: "Maya Haddad",
  bio: "Stoneware made in small batches.\nNew pieces on the first of the month.",
  avatarUrl: null,
  theme: "forest",
  socials: [
    { platform: "instagram", url: "https://instagram.com/example" },
    { platform: "tiktok", url: "https://www.tiktok.com/@example" },
    { platform: "email", url: "mailto:hello@example.com" },
  ],
  showBadge: false,
  buttons: [
    { id: "shop", label: "Shop the new batch", href: "#" },
    { id: "class", label: "Book a wheel class", href: "#" },
    { id: "care", label: "How to look after stoneware", href: "#" },
    { id: "stockists", label: "Stockists", href: "#" },
  ],
};
