import { reportPath } from "@/lib/abuse-reports";
import { wordmarkSvg } from "@/lib/brand";
import type { InstanceBranding } from "@/lib/branding";
import { APP_NAME } from "@/lib/constants";
import { escapeHtml } from "@/lib/html-escape";
import {
  continueLabel,
  describeDestination,
  INSECURE_NOTE,
  LOOKALIKE_NOTE,
  WARNING_NOTES,
  type PreviewPageView,
} from "@/lib/preview-page";

/**
 * Self-contained, script-free pages for the redirect route handler (route handlers can't render the React
 * pages): "not found", "gone" and the optional preview before a redirect. Themed with prefers-color-scheme to
 * match the app, and branded per instance. Every value that reaches the HTML is escaped; the accent colour is
 * validated as `#RRGGBB` before it is stored.
 */

export type GoneReason = "expired" | "limit" | "disabled";

const GONE_TEXT: Record<GoneReason, { title: string; body: string }> = {
  expired: {
    title: "This link has expired",
    body: "The owner set this link to stop working after a certain date.",
  },
  limit: {
    title: "This link reached its visit limit",
    body: "The owner allowed only a limited number of visits, and they've all been used.",
  },
  disabled: {
    title: "This link has been disabled",
    body: "The owner or an administrator turned this link off.",
  },
};

export function isGoneReason(value: unknown): value is GoneReason {
  return value === "expired" || value === "limit" || value === "disabled";
}

/**
 * The CSP of these pages: nothing runs, styles are inline, and images only load when a logo is configured or the
 * link's owner added a picture (which this site serves).
 */
export function staticPageCsp(
  branding: InstanceBranding = {},
  { ownImage = false }: { ownImage?: boolean } = {},
): string {
  const images = [...(ownImage ? ["'self'"] : []), ...(branding.logoUrl ? ["https:"] : [])];
  return [
    "default-src 'none'",
    "style-src 'unsafe-inline'",
    ...(images.length > 0 ? [`img-src ${images.join(" ")}`] : []),
    "frame-ancestors 'none'",
    "base-uri 'none'",
    "form-action 'none'",
  ].join("; ");
}

interface PageParts {
  title: string;
  /** The large number, or nothing. */
  status?: string;
  heading: string;
  /** Trusted HTML, built from escaped parts. */
  bodyHtml: string;
  branding: InstanceBranding;
  testId?: string;
  attributes?: string;
  /** The closing "home" button; pages with their own actions leave it out. */
  home?: boolean;
  /** Nothing on the page can be clicked or focused. */
  inert?: boolean;
  /** Loads the same address again after this many seconds. */
  refreshSeconds?: number;
}

/** The operator's own logo; nothing when they only set a name, which is in the title; otherwise ours. */
function logo(branding: InstanceBranding): string {
  if (branding.logoUrl) {
    const name = branding.brandName ?? APP_NAME;
    return `<img class="logo" src="${escapeHtml(branding.logoUrl)}" alt="${escapeHtml(name)}">`;
  }
  if (branding.brandName) return "";
  return wordmarkSvg(
    { ink: "currentColor", slash: "var(--accent)" },
    `class="mark" role="img" aria-label="${escapeHtml(APP_NAME)}"`,
  );
}

function page({
  title,
  status,
  heading,
  bodyHtml,
  branding,
  testId,
  attributes,
  home = true,
  inert = false,
  refreshSeconds,
}: PageParts): string {
  const name = branding.brandName ?? APP_NAME;
  const accent = branding.accentColor
    ? `:root, :root { --accent:${escapeHtml(branding.accentColor)}; --btn:${escapeHtml(branding.accentColor)}; --btn-fg:#ffffff; }
  @media (prefers-color-scheme: dark) { :root { --accent:${escapeHtml(branding.accentColor)}; --btn:${escapeHtml(branding.accentColor)}; --btn-fg:#ffffff; } }`
    : "";
  const homeUrl = branding.homeUrl ?? "/";
  const homeLabel = branding.homeLabel ?? `Go to ${name}`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">${refreshSeconds ? `\n<meta http-equiv="refresh" content="${refreshSeconds}">` : ""}
<title>${escapeHtml(title)} · ${escapeHtml(name)}</title>
<style>
  :root { color-scheme: light dark; --bg:#faf8f5; --fg:#1a1814; --muted:#6b645a; --border:#e7e1d8; --card:#fffdfa; --accent:#0f7a55; --warn:oklch(0.56 0.12 70.4); --btn:#1a1814; --btn-fg:#f2ede6; }
  @media (prefers-color-scheme: dark) { :root { --bg:#151311; --fg:#f2ede6; --muted:#a39c91; --border:#35302b; --card:#1e1b18; --accent:#3dbf8a; --warn:oklch(0.759 0.138 75.5); --btn:#f2ede6; --btn-fg:#151311; } }
  ${accent}
  * { box-sizing:border-box; }
  body { margin:0; min-height:100vh; display:grid; place-items:center; background:var(--bg); color:var(--fg); line-height:1.6;
         font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif; }
  main { width:100%; max-width:34rem; padding:2.5rem 1.5rem; overflow-wrap:anywhere; }
  .logo { max-height:3rem; max-width:12rem; margin:0 0 2rem; display:block; }
  .mark { height:1.6rem; width:auto; margin:0 0 2.25rem; display:block; }
  .code { font:500 1rem/1 ui-monospace, monospace; color:var(--accent); margin:0 0 .75rem; }
  h1 { font-weight:700; letter-spacing:-.03em; font-size:2rem; line-height:1.12; margin:0 0 1rem; }
  p { color:var(--muted); margin:0 0 1rem; }
  kbd { font-family: ui-monospace, monospace; font-size:.95em; color:var(--fg); }
  .url { padding:.9rem 1rem; background:var(--card); border:1px solid var(--border); border-radius:.375rem; color:var(--muted); font:.95rem/1.5 ui-monospace, monospace; word-break:break-all; max-height:9.5rem; overflow:auto; }
  .url strong { color:var(--fg); font-weight:700; }
  .note { color:var(--fg); border-left:3px solid var(--warn); padding-left:.8rem; }
  .own { margin:1.75rem 0; padding:1.25rem 0; border-top:1px solid var(--border); border-bottom:1px solid var(--border); }
  .own-label { font-size:.875rem; margin:0 0 .75rem; }
  .own img { display:block; max-width:100%; max-height:18rem; height:auto; border-radius:.375rem; margin:0 0 1rem; }
  .own h2 { font-size:1.25rem; line-height:1.25; margin:0 0 .4rem; }
  .own-text { white-space:pre-line; color:var(--fg); margin:0; }
  .actions { display:flex; flex-wrap:wrap; align-items:center; gap:.5rem .9rem; margin:1.5rem 0 1rem; }
  .goes { color:var(--fg); font-weight:600; }
  a.button { display:inline-block; background:var(--btn); color:var(--btn-fg); padding:.75rem 1.2rem; border-radius:.375rem; text-decoration:none; font-weight:500; }
  a.quiet { color:var(--muted); font-size:.95rem; }
  a:focus-visible, .url:focus-visible { outline:3px solid var(--accent); outline-offset:2px; }
</style>
</head>
<body${inert ? " inert" : ""}>
<main${testId ? ` data-testid="${escapeHtml(testId)}"` : ""}${attributes ?? ""}>
  ${logo(branding)}
  ${status ? `<p class="code">${escapeHtml(status)}</p>` : ""}
  <h1>${escapeHtml(heading)}</h1>
  ${bodyHtml}
  ${home ? `<a class="button" href="${escapeHtml(homeUrl)}">${escapeHtml(homeLabel)}</a>` : ""}
</main>
</body>
</html>`;
}

export function notFoundHtml(code: string, branding: InstanceBranding = {}): string {
  const message = branding.notFoundMessage;
  return page({
    title: "Link not found",
    status: "404",
    heading: "This short link doesn't exist",
    bodyHtml: `<p>${
      message
        ? escapeHtml(message)
        : `No link matches <kbd>/${escapeHtml(code)}</kbd>. It may have been mistyped or deleted.`
    }</p>`,
    branding,
  });
}

/**
 * For everything that needs the database while it is away. Served with HTTP 503. It loads itself again, so someone
 * who followed a short link still gets where they were going.
 */
export function unavailableHtml(branding: InstanceBranding = {}): string {
  return page({
    title: "Back in a moment",
    status: "503",
    heading: "Back in a moment",
    bodyHtml:
      "<p>This page cannot be loaded right now. The problem is on our side and only temporary.</p><p>You can leave it open: it tries again by itself every 15 seconds.</p>",
    branding,
    testId: "unavailable-page",
    refreshSeconds: 15,
  });
}

/** The page for expired, disabled and limit-reached links. Served with HTTP 410. */
export function goneHtml(reason: GoneReason, code: string, branding: InstanceBranding = {}): string {
  const text = GONE_TEXT[reason];
  return page({
    title: "Link unavailable",
    status: "410",
    heading: text.title,
    bodyHtml: `<p><kbd>/${escapeHtml(code)}</kbd></p><p>${escapeHtml(branding.goneMessage ?? text.body)}</p>`,
    branding,
    testId: "gone-page",
    attributes: ` data-reason="${reason}"`,
  });
}

export interface InterstitialOptions {
  /** The owner's own words, picture and warning. */
  page?: PreviewPageView | null;
  /** For the editor: the page can be looked at but nothing in it can be used. */
  inert?: boolean;
  /** Where "do not continue" leads: this site's front page (absolute on a custom domain). */
  siteHome?: string;
}

/**
 * "You are about to leave": shown instead of redirecting when a link asks for a preview. Plain anchor, no
 * scripts, no automatic redirect, so a visitor can see where they are going before they go. The heading, the
 * address and the host beside the button are fixed; the owner's text sits in its own labelled block.
 */
export function interstitialHtml(
  destination: string,
  code: string,
  branding: InstanceBranding = {},
  /** The instance's `REFERRER_POLICY`, applied to the Continue link like it is to redirects. */
  referrerPolicy = "strict-origin-when-cross-origin",
  { page: own = null, inert = false, siteHome = "/" }: InterstitialOptions = {},
): string {
  const parts = describeDestination(destination);
  const host = escapeHtml(parts.host);
  const safe = /^https?:\/\//i.test(destination) ? destination : "/";
  const button = continueLabel(own, parts.host);
  const note = (text: string, testId: string) =>
    `<p class="note" data-testid="${testId}">${escapeHtml(text)}</p>`;
  const hasOwn = own && (own.heading || own.message || own.imageUrl);
  return page({
    title: "Before you go",
    heading: "You are about to leave",
    bodyHtml: `<p>The short link <kbd>/${escapeHtml(code)}</kbd> goes to this address:</p>
  <p class="url" data-testid="interstitial-url" tabindex="0">${escapeHtml(parts.before)}<strong data-testid="interstitial-host">${host}</strong>${escapeHtml(parts.after)}</p>
  ${parts.insecure ? note(INSECURE_NOTE, "interstitial-insecure") : ""}
  ${parts.lookalike ? note(LOOKALIKE_NOTE, "interstitial-lookalike") : ""}
  ${own && own.warning !== "none" ? note(WARNING_NOTES[own.warning], "interstitial-warning") : ""}
  ${
    hasOwn
      ? `<section class="own" data-testid="interstitial-own" aria-label="From the person who shared this link">
    <p class="own-label">From the person who shared this link</p>
    ${own.imageUrl ? `<img src="${escapeHtml(own.imageUrl)}" alt="">` : ""}
    ${own.heading ? `<h2 dir="auto">${escapeHtml(own.heading)}</h2>` : ""}
    ${own.message ? `<p class="own-text" dir="auto">${escapeHtml(own.message)}</p>` : ""}
  </section>`
      : ""
  }
  <p class="actions"><a class="button" dir="auto" data-testid="interstitial-continue" href="${escapeHtml(safe)}" rel="noopener nofollow" referrerpolicy="${escapeHtml(referrerPolicy)}">${escapeHtml(button.text)}</a>${
    button.showHost ? ` <span class="goes" data-testid="interstitial-goes">goes to ${host}</span>` : ""
  }</p>
  <p><a class="quiet" href="${escapeHtml(siteHome)}">Do not continue, go to ${escapeHtml(branding.brandName ?? APP_NAME)} instead</a></p>
  <p><a class="quiet" data-testid="interstitial-report" rel="nofollow" href="${escapeHtml(siteHome.replace(/\/$/, "") + reportPath(code))}">Report this link</a></p>`,
    branding,
    testId: "interstitial",
    home: false,
    inert,
  });
}
