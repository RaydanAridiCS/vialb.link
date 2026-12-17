import { WORDMARK } from "@/lib/brand";
import { escapeHtml } from "@/server/lib/html";

const HEIGHT = 28;

/** The top of every email. Mail apps that hide pictures show the name in its place. */
export function emailLogo(siteUrl: string, appName: string): string {
  const width = Math.round((HEIGHT * WORDMARK.width) / WORDMARK.height);
  return `<img src="${escapeHtml(siteUrl)}/icons/wordmark.png" width="${width}" height="${HEIGHT}" alt="${escapeHtml(appName)}" style="display: block; border: 0; font-size: 22px; font-weight: 700; line-height: ${HEIGHT}px; color: #1a1814;">`;
}
