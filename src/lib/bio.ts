import { BIO_RESERVED_HANDLES, LIMITS } from "@/lib/constants";

/**
 * Link-in-bio rules shared by the dashboard form and the server. Pure: no I/O, so the same code
 * validates in the browser and again in `BioService`.
 */

export const HANDLE_PATTERN = /^[a-z0-9_]+$/;

/** Lowercases and drops a leading "@", so "  @Alice " and "alice" are the same handle. */
export function normalizeHandle(raw: string): string {
  return raw.trim().replace(/^@+/, "").toLowerCase();
}

/** Returns a message for people, or `null` when the (normalized) handle is acceptable. */
export function handleProblem(handle: string): string | null {
  if (handle.length < LIMITS.bioHandleMin || handle.length > LIMITS.bioHandleMax) {
    return `Handles are ${LIMITS.bioHandleMin}-${LIMITS.bioHandleMax} characters`;
  }
  if (!HANDLE_PATTERN.test(handle)) return "Use only letters, numbers and underscores";
  if (BIO_RESERVED_HANDLES.has(handle)) return "This handle is reserved, please choose another";
  return null;
}

export const SOCIAL_PLATFORMS = [
  "website",
  "email",
  "instagram",
  "tiktok",
  "youtube",
  "x",
  "github",
  "linkedin",
  "facebook",
  "twitch",
  "spotify",
  "whatsapp",
  "telegram",
  "phone",
  "threads",
  "snapchat",
  "discord",
  "pinterest",
  "reddit",
  "bluesky",
  "mastodon",
  "soundcloud",
  "applemusic",
  "patreon",
  "kofi",
  "substack",
  "medium",
  "behance",
  "dribbble",
] as const;
export type SocialPlatform = (typeof SOCIAL_PLATFORMS)[number];

export interface SocialLink {
  platform: SocialPlatform;
  url: string;
}

interface PlatformRule {
  label: string;
  /** Allowed hosts (subdomains such as www. or open. match too). Absent where any site is fine, and for addresses. */
  hosts?: readonly string[];
  /** Turns a bare handle ("alice" or "@alice") into a profile URL. */
  fromHandle?: (handle: string) => string;
  /** Turns a phone number, given as digits with the country code, into a link. */
  fromPhone?: (digits: string) => string;
  /** What to type, when it is not a handle or a link. */
  placeholder?: string;
}

export const SOCIAL_RULES: Record<SocialPlatform, PlatformRule> = {
  website: { label: "Website" },
  email: { label: "Email", placeholder: "you@example.com" },
  instagram: {
    label: "Instagram",
    hosts: ["instagram.com"],
    fromHandle: (h) => `https://instagram.com/${h}`,
  },
  tiktok: { label: "TikTok", hosts: ["tiktok.com"], fromHandle: (h) => `https://www.tiktok.com/@${h}` },
  youtube: {
    label: "YouTube",
    hosts: ["youtube.com", "youtu.be"],
    fromHandle: (h) => `https://www.youtube.com/@${h}`,
  },
  x: { label: "X", hosts: ["x.com", "twitter.com"], fromHandle: (h) => `https://x.com/${h}` },
  github: { label: "GitHub", hosts: ["github.com"], fromHandle: (h) => `https://github.com/${h}` },
  linkedin: {
    label: "LinkedIn",
    hosts: ["linkedin.com"],
    fromHandle: (h) => `https://www.linkedin.com/in/${h}`,
  },
  facebook: {
    label: "Facebook",
    hosts: ["facebook.com", "fb.com"],
    fromHandle: (h) => `https://facebook.com/${h}`,
  },
  twitch: { label: "Twitch", hosts: ["twitch.tv"], fromHandle: (h) => `https://twitch.tv/${h}` },
  spotify: { label: "Spotify", hosts: ["spotify.com"] },
  whatsapp: {
    label: "WhatsApp",
    hosts: ["wa.me", "whatsapp.com"],
    fromPhone: (digits) => `https://wa.me/${digits}`,
    placeholder: "Number with country code",
  },
  telegram: {
    label: "Telegram",
    hosts: ["t.me", "telegram.me"],
    fromHandle: (h) => `https://t.me/${h}`,
  },
  phone: { label: "Phone", fromPhone: (digits) => `tel:+${digits}`, placeholder: "Number with country code" },
  threads: {
    label: "Threads",
    hosts: ["threads.com", "threads.net"],
    fromHandle: (h) => `https://www.threads.com/@${h}`,
  },
  snapchat: {
    label: "Snapchat",
    hosts: ["snapchat.com"],
    fromHandle: (h) => `https://www.snapchat.com/add/${h}`,
  },
  discord: {
    label: "Discord",
    hosts: ["discord.gg", "discord.com"],
    placeholder: "https://discord.gg/…",
  },
  pinterest: {
    label: "Pinterest",
    hosts: ["pinterest.com", "pin.it"],
    fromHandle: (h) => `https://www.pinterest.com/${h}`,
  },
  reddit: {
    label: "Reddit",
    hosts: ["reddit.com"],
    fromHandle: (h) => `https://www.reddit.com/user/${h}`,
  },
  bluesky: {
    label: "Bluesky",
    hosts: ["bsky.app"],
    fromHandle: (h) => `https://bsky.app/profile/${h.includes(".") ? h : `${h}.bsky.social`}`,
  },
  mastodon: { label: "Mastodon", placeholder: "@you@server.social" },
  soundcloud: {
    label: "SoundCloud",
    hosts: ["soundcloud.com"],
    fromHandle: (h) => `https://soundcloud.com/${h}`,
  },
  applemusic: {
    label: "Apple Music",
    hosts: ["music.apple.com"],
    placeholder: "https://music.apple.com/…",
  },
  patreon: {
    label: "Patreon",
    hosts: ["patreon.com"],
    fromHandle: (h) => `https://www.patreon.com/${h}`,
  },
  kofi: { label: "Ko-fi", hosts: ["ko-fi.com"], fromHandle: (h) => `https://ko-fi.com/${h}` },
  substack: {
    label: "Substack",
    hosts: ["substack.com"],
    fromHandle: (h) => `https://substack.com/@${h}`,
  },
  medium: { label: "Medium", hosts: ["medium.com"], fromHandle: (h) => `https://medium.com/@${h}` },
  behance: {
    label: "Behance",
    hosts: ["behance.net"],
    fromHandle: (h) => `https://www.behance.net/${h}`,
  },
  dribbble: {
    label: "Dribbble",
    hosts: ["dribbble.com"],
    fromHandle: (h) => `https://dribbble.com/${h}`,
  },
};

/** Networks that may point at any site, so their links get the same checks as any destination. */
export function isOpenPlatform(platform: SocialPlatform): boolean {
  return platform === "website" || platform === "mastodon";
}

export function isSocialPlatform(value: string): value is SocialPlatform {
  return (SOCIAL_PLATFORMS as readonly string[]).includes(value);
}

const BARE_HANDLE = /^@?([A-Za-z0-9._-]{1,50})$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^(\+|00)?[0-9][0-9 ()./-]*$/;
const FEDIVERSE = /^@?([A-Za-z0-9_.-]{1,50})@([A-Za-z0-9.-]+\.[A-Za-z]{2,})$/;

export type SocialResult = { ok: true; url: string } | { ok: false; error: string };

function hostMatches(host: string, allowed: readonly string[]): boolean {
  return allowed.some((h) => host === h || host.endsWith(`.${h}`));
}

/**
 * Normalizes what someone typed for a social field into the URL that is stored and rendered.
 * Brand platforms only accept their own hosts, so a "Spotify" button cannot point somewhere else;
 * `website` accepts any http(s) URL (the service additionally runs it through the destination checks).
 */
export function normalizeSocialUrl(platform: SocialPlatform, raw: string): SocialResult {
  const value = raw.trim();
  if (!value) return { ok: false, error: "Enter a value" };
  if (value.length > LIMITS.urlMaxLength) {
    return { ok: false, error: `Links can be at most ${LIMITS.urlMaxLength} characters` };
  }

  if (platform === "email") {
    const address = value.replace(/^mailto:/i, "");
    if (address.length > 254 || !EMAIL.test(address))
      return { ok: false, error: "Enter a valid email address" };
    return { ok: true, url: `mailto:${address}` };
  }

  const rule = SOCIAL_RULES[platform];
  if (rule.fromPhone) {
    const number = value.replace(/^tel:/i, "");
    if (PHONE.test(number)) {
      const digits = number.replace(/[^0-9]/g, "").replace(/^00/, "");
      // The longest number in the world has 15 digits. One that starts with 0 has no country code.
      if (digits.length < 7 || digits.length > 15 || digits.startsWith("0")) {
        return { ok: false, error: "Enter the number with its country code, e.g. +961 1 234 567" };
      }
      return { ok: true, url: rule.fromPhone(digits) };
    }
    if (!rule.hosts) {
      return { ok: false, error: "Enter the number with its country code, e.g. +961 1 234 567" };
    }
  }
  const fediverse = platform === "mastodon" ? FEDIVERSE.exec(value) : null;
  if (fediverse) return { ok: true, url: `https://${fediverse[2]?.toLowerCase()}/@${fediverse[1]}` };

  // "alice" or "@alice" is a handle; anything with a dot needs the "@" ("@a.b") so "github.com" stays a host.
  const bare = BARE_HANDLE.exec(value);
  let candidate = value;
  // Bluesky handles are domain names, so there "alice.bsky.social" is a handle too.
  const dotted = platform === "bluesky" && value.toLowerCase() !== "bsky.app";
  if (bare?.[1] && rule.fromHandle && (value.startsWith("@") || !value.includes(".") || dotted)) {
    candidate = rule.fromHandle(bare[1]);
  } else if (!/^[a-z][a-z0-9+.-]*:/i.test(value)) {
    candidate = `https://${value}`;
  }

  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    return { ok: false, error: "Enter a valid link" };
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return { ok: false, error: "Links must start with http:// or https://" };
  }
  if (url.username || url.password)
    return { ok: false, error: "Links cannot contain a username or password" };
  const host = url.hostname.toLowerCase();
  if (rule.hosts && !hostMatches(host, rule.hosts)) {
    return { ok: false, error: `This does not look like a link to ${rule.label}` };
  }
  if (isOpenPlatform(platform) && !host.includes(".")) return { ok: false, error: "Enter a valid website" };

  // Brand profiles are always https; a personal website keeps the scheme it was given.
  if (platform !== "website") url.protocol = "https:";
  url.hash = "";
  return { ok: true, url: url.toString() };
}
