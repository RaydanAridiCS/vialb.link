/** The request header in which the proxy tells pages which address was asked for. */
export const RETURN_PATH_HEADER = "x-return-path";

const HOME = "/dashboard";

/**
 * Where to go after signing in. Only pages of the app itself are accepted: the value comes from the address bar, so
 * anything else could send a freshly signed-in person to another site.
 */
export function safeReturnPath(value: unknown): string {
  if (typeof value !== "string" || value.length > 500) return HOME;
  if (!value.startsWith("/") || value.startsWith("//") || /[\\\u0000-\u001f]/.test(value)) return HOME;
  let url: URL;
  try {
    url = new URL(value, "http://here.invalid");
  } catch {
    return HOME;
  }
  if (url.origin !== "http://here.invalid") return HOME;
  if (!/^\/(dashboard|admin|invite)(\/|$)/.test(url.pathname)) return HOME;
  return url.pathname + url.search;
}

/** The address of a sign-in page that comes back to `path` afterwards. */
export function withReturnPath(
  page: "/sign-in" | "/sign-up" | "/two-factor" | "/verify-email",
  path: string,
): string {
  const safe = safeReturnPath(path);
  return safe === HOME ? page : `${page}?next=${encodeURIComponent(safe)}`;
}
