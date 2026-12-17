import type { SocialPlatform } from "@/lib/bio";

/**
 * Where each app keeps the link on a profile, from the app's own help pages. Used after publishing a bio page and in
 * the guides. Menus move: when a step is wrong, read `source` again and change it here.
 */
export interface ProfileSteps {
  platform: SocialPlatform;
  name: string;
  steps: readonly string[];
  /** Something that can stop people half-way. */
  note?: string;
  source: string;
}

export const PROFILE_STEPS = [
  {
    platform: "instagram",
    name: "Instagram",
    steps: [
      "Open your profile and tap Edit profile.",
      "Tap Links, then Add external link.",
      "Paste the address, give it a title and tap Done.",
    ],
    source: "https://help.instagram.com/362497417173378",
  },
  {
    platform: "tiktok",
    name: "TikTok",
    steps: ["Open Profile and tap Edit profile.", "Tap Add next to Links.", "Paste the address and save."],
    note: "TikTok only offers this from 1,000 followers, or with a verified business account. Until then, write the address in your bio.",
    source:
      "https://support.tiktok.com/en/getting-started/setting-up-your-profile/linking-another-social-media-account",
  },
  {
    platform: "x",
    name: "X",
    steps: ["Open your profile and choose Edit profile.", "Paste the address under Website.", "Choose Save."],
    source: "https://help.x.com/en/managing-your-account/how-to-customize-your-profile",
  },
  {
    platform: "youtube",
    name: "YouTube",
    steps: [
      "Open YouTube Studio on a computer and choose Customization, then Profile.",
      "Under Links, choose Add link, then fill in a title and the address.",
      "Choose Publish. The first link is shown next to your Subscribe button.",
    ],
    source: "https://support.google.com/youtube/answer/2657964",
  },
  {
    platform: "linkedin",
    name: "LinkedIn",
    steps: [
      "Open your profile and choose Contact info.",
      "Choose the pencil, then Add website.",
      "Paste the address, pick a type and save.",
    ],
    source: "https://www.linkedin.com/help/linkedin/answer/a548010",
  },
] as const satisfies readonly ProfileSteps[];
