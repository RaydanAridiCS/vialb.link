import type { DatabaseProblem } from "@/lib/db-errors";

/**
 * Whether the database can be used, shared by everything in this server process. The monitor
 * (`src/server/db/monitor.ts`) writes it; the proxy reads it, so a request that needs the database is answered
 * at once instead of waiting for a connection that will not come. Lives on `globalThis` because Next bundles the
 * proxy apart from the rest of the server.
 */
declare global {
  var __vialbDatabaseProblem: DatabaseProblem | null | undefined;
}

/** `null` while it works, and before the first check: nobody is turned away on a guess. */
export function currentDatabaseProblem(): DatabaseProblem | null {
  return globalThis.__vialbDatabaseProblem ?? null;
}

export function setDatabaseProblem(problem: DatabaseProblem | null): void {
  globalThis.__vialbDatabaseProblem = problem;
}

/** Fails at once when the database is known to be away, instead of waiting for a connection that will not come. */
export function assertDatabase(): void {
  const problem = currentDatabaseProblem();
  if (problem === null) return;
  throw Object.assign(new Error(`The database is not available (${problem})`), { code: "CONNECTION_CLOSED" });
}

/** How long clients and crawlers are asked to wait. */
export const DATABASE_RETRY_AFTER_SECONDS = 30;

const DATABASE_PAGES =
  /^\/(dashboard|admin|sign-in|sign-up|forgot-password|reset-password|two-factor|verify-email|invite|p|s|stats|u)(\/|$)/;
/** API routes that answer from code alone. */
const FREE_API = /^\/api\/(health|v1\/openapi\.json|convert\/snippet\.js)(\/|$)/;

/**
 * Whether an address is useless without the database. Public pages, the sitemap and files are not on the list;
 * they fall back to what they know. `isShortCode` is the proxy's own test for a single segment.
 */
export function needsDatabase(pathname: string, isShortCode: boolean): boolean {
  if (isShortCode || pathname.startsWith("/@")) return true;
  if (pathname.startsWith("/api/")) return !FREE_API.test(pathname);
  if (DATABASE_PAGES.test(pathname)) return true;
  // The picture and the QR code of a short link: /{code}/card and /{code}/qr.
  return /^\/[A-Za-z0-9_-]{1,50}\/(card|qr)$/.test(pathname);
}
