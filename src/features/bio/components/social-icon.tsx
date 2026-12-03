import { Globe, Link2, Mail, Phone } from "lucide-react";
import {
  siApplemusic,
  siBehance,
  siBluesky,
  siDiscord,
  siDribbble,
  siFacebook,
  siGithub,
  siInstagram,
  siKofi,
  siMastodon,
  siMedium,
  siPatreon,
  siPinterest,
  siReddit,
  siSnapchat,
  siSoundcloud,
  siSpotify,
  siSubstack,
  siTelegram,
  siThreads,
  siTiktok,
  siTwitch,
  siWhatsapp,
  siX,
  siYoutube,
} from "simple-icons";
import type { SocialPlatform } from "@/lib/bio";

/** lucide-react has no brand icons, so these come from simple-icons (CC0). It has no LinkedIn mark, so that one is a plain link icon. */
const BRAND_PATHS: Partial<Record<SocialPlatform, string>> = {
  instagram: siInstagram.path,
  tiktok: siTiktok.path,
  youtube: siYoutube.path,
  x: siX.path,
  github: siGithub.path,
  facebook: siFacebook.path,
  twitch: siTwitch.path,
  spotify: siSpotify.path,
  whatsapp: siWhatsapp.path,
  telegram: siTelegram.path,
  threads: siThreads.path,
  snapchat: siSnapchat.path,
  discord: siDiscord.path,
  pinterest: siPinterest.path,
  reddit: siReddit.path,
  bluesky: siBluesky.path,
  mastodon: siMastodon.path,
  soundcloud: siSoundcloud.path,
  applemusic: siApplemusic.path,
  patreon: siPatreon.path,
  kofi: siKofi.path,
  substack: siSubstack.path,
  medium: siMedium.path,
  behance: siBehance.path,
  dribbble: siDribbble.path,
};

export function SocialIcon({ platform, className }: { platform: SocialPlatform; className?: string }) {
  const path = BRAND_PATHS[platform];
  if (path) {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>
        <path d={path} />
      </svg>
    );
  }
  if (platform === "email") return <Mail aria-hidden className={className} />;
  if (platform === "phone") return <Phone aria-hidden className={className} />;
  if (platform === "website") return <Globe aria-hidden className={className} />;
  return <Link2 aria-hidden className={className} />;
}
