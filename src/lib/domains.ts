import { APP_NAME } from "@/lib/constants";

/** How many domains one workspace may add. */
export const MAX_DOMAINS_PER_WORKSPACE = 10;

/** Where the TXT record that proves ownership goes: `_vialb.go.example.com`. */
export function verificationRecordName(hostname: string): string {
  return `_${APP_NAME.toLowerCase()}.${hostname}`;
}

/** What the TXT record must say. */
export function verificationRecordValue(token: string): string {
  return `${APP_NAME.toLowerCase()}-verify=${token}`;
}

export type HostnameProblem = "empty" | "invalid" | "ip" | "single_label" | "too_long";

export const HOSTNAME_PROBLEM_MESSAGES: Record<HostnameProblem, string> = {
  empty: "Enter a domain, such as go.example.com",
  invalid: "That is not a domain name. Enter only the name, such as go.example.com",
  ip: "Use a domain name, not an IP address",
  single_label: "Use a full domain name with a dot, such as go.example.com",
  too_long: "That domain name is too long",
};

const LABEL = /^(?!-)[a-z0-9-]{1,63}(?<!-)$/;

/**
 * Turns what someone typed (`https://Go.Example.com/`, `go.example.com.`, `bücher.example`) into the stored form:
 * lowercase ASCII, punycode for international names, no scheme, port, path or trailing dot.
 */
export function normalizeHostname(
  input: string,
): { hostname: string; problem: null } | { hostname: null; problem: HostnameProblem } {
  const trimmed = input.trim();
  if (!trimmed) return { hostname: null, problem: "empty" };
  const withoutScheme = trimmed.replace(/^[a-z][a-z0-9+.-]*:\/\//i, "");
  if (/[/?#@\s:]/.test(withoutScheme.replace(/\/+$/, ""))) return { hostname: null, problem: "invalid" };
  let hostname: string;
  try {
    hostname = new URL(`http://${withoutScheme.replace(/\/+$/, "")}`).hostname;
  } catch {
    return { hostname: null, problem: "invalid" };
  }
  hostname = hostname.replace(/\.$/, "").toLowerCase();
  // URL parsing has already turned every IPv4 spelling into dotted quads and wrapped IPv6 in brackets.
  if (hostname.startsWith("[") || /^\d{1,3}(?:\.\d{1,3}){3}$/.test(hostname)) {
    return { hostname: null, problem: "ip" };
  }
  if (hostname.length > 253) return { hostname: null, problem: "too_long" };
  const labels = hostname.split(".");
  if (labels.length < 2) return { hostname: null, problem: "single_label" };
  if (!labels.every((label) => LABEL.test(label))) return { hostname: null, problem: "invalid" };
  // The last label is a top-level domain: letters, or an international one in punycode.
  if (!/^(?:[a-z]{2,63}|xn--[a-z0-9-]{1,59})$/.test(labels.at(-1) ?? "")) {
    return { hostname: null, problem: "invalid" };
  }
  return { hostname, problem: null };
}

/** The host of a request, without its port, lowercase: what the visitor typed. */
export function hostOfRequest(hostHeader: string | null | undefined): string | null {
  if (!hostHeader) return null;
  const host = hostHeader.trim().toLowerCase().replace(/\.$/, "");
  if (host.startsWith("[")) return host.slice(0, host.indexOf("]") + 1) || null;
  return host.replace(/:\d+$/, "") || null;
}

/** This site's own host names, from its configured addresses (`SITE_URL`, `BETTER_AUTH_URL`). */
export function siteHostsOf(...urls: (string | null | undefined)[]): string[] {
  const hosts = new Set<string>();
  for (const url of urls) {
    if (!url) continue;
    try {
      hosts.add(new URL(url).hostname.toLowerCase());
    } catch {
      // A bad address is reported by the startup checks.
    }
  }
  return [...hosts];
}

/**
 * Whether a request came in on this site itself rather than on someone's custom domain. Local names and bare
 * addresses count as this site, so health checks from inside the container and on the host keep working.
 */
export function isOwnHost(host: string, siteHosts: readonly string[]): boolean {
  return (
    siteHosts.includes(host) ||
    host === "localhost" ||
    host.startsWith("[") ||
    /^\d{1,3}(?:\.\d{1,3}){3}$/.test(host)
  );
}

/** Whether `hostname` is this site itself or one of its subdomains, which nobody can add as their own. */
export function isSiteHostname(hostname: string, siteHosts: readonly string[]): boolean {
  return siteHosts.some((site) => hostname === site || hostname.endsWith(`.${site}`));
}

/** Short links on a custom domain are always served over https: the certificate comes with the setup. */
export function domainBaseUrl(hostname: string): string {
  return `https://${hostname}`;
}
