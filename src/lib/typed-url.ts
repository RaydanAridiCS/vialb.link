/** "example.com/menu" as people type it, completed to an address. Anything that already has a scheme is left alone. */
export function completeUrl(value: string): string {
  const typed = value.trim();
  if (typed === "" || /^[a-z][a-z0-9+.-]*:/i.test(typed)) {
    // "example.com:8080/menu" has a port, not a scheme.
    if (!/^[^/:]+\.[^/:]+:\d/.test(typed)) return typed;
  }
  return /^[^\s/:?#]+\.[^\s/:?#.]+(?:[:/?#]|$)/.test(typed) ? `https://${typed}` : typed;
}

/** The address in a field, once it is one: complete, http(s), and with a dot in the host. */
export function readTypedUrl(value: string): string | null {
  try {
    const url = new URL(completeUrl(value));
    return /^https?:$/.test(url.protocol) && /[^.]\.[^.]/.test(url.hostname) ? url.href : null;
  } catch {
    return null;
  }
}

export const hostOf = (url: string) => new URL(url).hostname.replace(/^www\./, "");

const PENDING_URL_KEY = "vialb:pending-url";

/** Keeps an address typed before signing up, in this browser only, for the box on the dashboard. */
export function keepPendingUrl(url: string | null) {
  try {
    if (url) localStorage.setItem(PENDING_URL_KEY, url);
    else localStorage.removeItem(PENDING_URL_KEY);
  } catch {
    // Storage is off (private mode): the address has to be typed again.
  }
}

export function pendingUrl(): string | null {
  try {
    return localStorage.getItem(PENDING_URL_KEY);
  } catch {
    return null;
  }
}
