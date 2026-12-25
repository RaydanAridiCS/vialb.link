/**
 * What people can report, shared by the public form, the admin queue and the server. Pure: no I/O.
 */

/** Why someone reports a link or a page. The keys are stored, so they must not change; the words may. */
export const REPORT_REASONS = {
  scam: "Scam or phishing",
  malware: "Virus or harmful download",
  impersonation: "Pretends to be someone else",
  sexual: "Sexual content",
  hate: "Hate, threats or harassment",
  illegal: "Something illegal",
  spam: "Spam",
  other: "Something else",
} as const;

export type ReportReason = keyof typeof REPORT_REASONS;
export const REPORT_REASON_KEYS = Object.keys(REPORT_REASONS) as [ReportReason, ...ReportReason[]];

/** Longest address and note the form takes. */
export const REPORT_ADDRESS_MAX = 2048;
export const REPORT_DETAILS_MAX = 1000;

/** What a typed address points at. `host` is `null` when only the name was typed. */
export type ReportedAddress = { host: string | null } & (
  { kind: "handle"; handle: string } | { kind: "code"; code: string }
);

/** Pages that carry the short code in their second part: the password page, the shared-link page, the gone page. */
const CODE_PAGES = new Set(["p", "s", "gone"]);

/**
 * Reads what someone pasted: `vialb.link/abc`, `https://vialb.link/@name?x=1`, `@name` or just `abc`. Whether the
 * host is this site, and whether anything lives there, is for the server to find out.
 */
export function parseReportedAddress(input: string): ReportedAddress | null {
  const text = input.trim();
  const bare = /^\/?(@?[A-Za-z0-9_-]{1,50})$/.exec(text)?.[1];
  if (bare) return named(bare, null);

  let url: URL;
  let parts: string[];
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `https://${text}`);
    parts = url.pathname.split("/").filter(Boolean).map(decodeURIComponent);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  const [first = "", second = ""] = parts;
  if (first === "u" && second) return named(`@${second}`, url.hostname);
  return named(CODE_PAGES.has(first) && second ? second : first, url.hostname);
}

function named(name: string, host: string | null): ReportedAddress | null {
  if (!/^@?[A-Za-z0-9_-]{1,50}$/.test(name)) return null;
  return name.startsWith("@")
    ? { kind: "handle", handle: name.slice(1), host }
    : { kind: "code", code: name, host };
}

/** The form with the address filled in. `about` is a short code, or a handle with its `@`. */
export function reportPath(about: string): string {
  return `/report?about=${encodeURIComponent(about)}`;
}
