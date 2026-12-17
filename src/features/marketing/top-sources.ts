import type { ReportSource } from "@/features/showcase/report-card";
import type { LinkAnalytics } from "@/server/services/analytics.service";

const NAMES: Record<string, string> = {
  "instagram.com": "Instagram",
  "t.co": "X",
  "x.com": "X",
  "linkedin.com": "LinkedIn",
  "news.ycombinator.com": "Hacker News",
  "google.com": "Google",
  "youtube.com": "YouTube",
  "facebook.com": "Facebook",
  "reddit.com": "Reddit",
  "producthunt.com": "Product Hunt",
  "open.spotify.com": "Spotify",
  "podcasts.apple.com": "Apple Podcasts",
};

/** Where clicks came from, by the names people use. Clicks without a referrer are "Direct". */
export function topSources(data: LinkAnalytics, count: number): ReportSource[] {
  return data.dimensions.referrer_host.slice(0, count).map(({ value, clicks }) => {
    const host = value.replace(/^(www|l|m|lm|out)\./, "");
    return { name: host === "Unknown" ? "Direct" : (NAMES[host] ?? host), clicks };
  });
}
