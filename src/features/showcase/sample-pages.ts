import type { SocialLink } from "@/lib/bio";
import { bioLook, type BioLookId } from "@/lib/bio-looks";
import { DEFAULT_BIO_STYLE } from "@/lib/bio-style";
import type { BioPageDto } from "@/server/services/bio.service";
import { PICTURES, type PictureName } from "./pictures";

/**
 * Examples of what bio pages can look like. The names are the visitor's to fill in ("Your Name"), never an invented
 * person's; the words and links under them are real enough to show the idea.
 */
interface Sample {
  handle: string;
  name: string;
  bio: string;
  look: BioLookId;
  avatar: PictureName;
  socials: SocialLink["platform"][];
  links: (string | { label: string; picture?: PictureName; standsOut?: boolean })[];
}

function page(sample: Sample): BioPageDto {
  const look = bioLook(sample.look);
  return {
    handle: sample.handle,
    displayName: sample.name,
    bio: sample.bio,
    avatarUrl: PICTURES[sample.avatar],
    backgroundUrl: null,
    theme: look?.theme ?? "paper",
    style: look?.style ?? DEFAULT_BIO_STYLE,
    socials: sample.socials.map((platform) => ({ platform, url: "https://example.com" })),
    showBadge: false,
    blocks: sample.links.map((entry) => {
      const link = typeof entry === "string" ? { label: entry } : entry;
      return {
        kind: "link" as const,
        id: link.label,
        label: link.label,
        href: "#",
        layout: "classic" as const,
        highlight: link.standsOut ?? false,
        imageUrl: link.picture ? PICTURES[link.picture] : null,
      };
    }),
  };
}

export const YOUR_PAGE = page({
  // The one address that is printed in QR codes. Nobody can take it: see BIO_RESERVED_HANDLES.
  handle: "username",
  name: "Your Name",
  bio: "Stoneware made in small batches.\nNew pieces on the first of the month.",
  look: "forest",
  avatar: "hands",
  socials: ["instagram", "tiktok", "email"],
  links: [
    { label: "Shop the new batch", picture: "bowl" },
    { label: "Book a wheel class", picture: "wheel" },
    "How to look after stoneware",
    "Visit the studio",
    "Stockists",
  ],
});

export const SAMPLE_PAGES: readonly BioPageDto[] = [
  page({
    handle: "yourcafe",
    name: "Your Café",
    bio: "Breakfast until noon, bread until it is gone.",
    look: "shopfront",
    avatar: "coffee",
    socials: ["instagram", "phone", "whatsapp"],
    links: ["Today's menu", "Book a table", "Order bread for tomorrow", "Our Sunday tables", "Find us"],
  }),
  page({
    handle: "yourchannel",
    name: "Your Channel",
    bio: "From the sofa to ten kilometres in twelve weeks.",
    look: "lime",
    avatar: "runner",
    socials: ["youtube", "instagram", "tiktok"],
    links: ["Start week one", "The shoes I wear", "Saturday group run", "My playlist", "Ask me anything"],
  }),
  YOUR_PAGE,
  page({
    handle: "yourmusic",
    name: "Your Music",
    bio: "Records, mostly from before you were born.",
    look: "afterhours",
    avatar: "turntable",
    socials: ["soundcloud", "spotify", "instagram"],
    links: [
      "New mix: Harbour, side B",
      "Where I play this Friday",
      "Book me",
      "Full track list",
      "Records for sale",
    ],
  }),
  page({
    handle: "yourshop",
    name: "Your Shop",
    bio: "Seasonal flowers, delivered by bicycle.",
    look: "petal",
    avatar: "peonies",
    socials: ["instagram", "pinterest", "whatsapp"],
    links: [
      { label: "This week's bunch", standsOut: true },
      "Weddings and events",
      "Delivery areas",
      "Make them last",
      "A bunch every month",
    ],
  }),
  page({
    handle: "yourbookshop",
    name: "Your Bookshop",
    bio: "Second-hand books and one very old cat.",
    look: "newsprint",
    avatar: "books",
    socials: ["instagram", "email"],
    links: [
      "Books we are looking for",
      "Reading group, Thursdays",
      "Gift cards",
      "Meet the cat",
      "Opening hours",
    ],
  }),
  page({
    handle: "yourclub",
    name: "Your Club",
    bio: "We swim at seven. All year.",
    look: "cobalt",
    avatar: "pool",
    socials: ["instagram", "whatsapp"],
    links: ["Join this Sunday", "Water temperature today", "What to bring", "Photos from May", "Say hello"],
  }),
  page({
    handle: "yourtrips",
    name: "Your Trips",
    bio: "Long trails, slow photographs.",
    look: "terrace",
    avatar: "lake",
    socials: ["youtube", "instagram"],
    links: ["Prints", "The packing list", "Trail maps", "Walk with me"],
  }),
];
