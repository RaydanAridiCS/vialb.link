import { DATABASE_RETRY_AFTER_SECONDS } from "@/lib/db-status";
import { databaseMonitor } from "@/server/db/monitor";

/**
 * Liveness + readiness. `?live` skips the database check (useful for
 * container liveness probes, so a database that is away does not take the
 * public pages down with it); the default also verifies Postgres.
 */
export async function GET(request: Request) {
  const headers = { "Cache-Control": "no-store" };
  if (new URL(request.url).searchParams.has("live")) {
    return Response.json({ status: "ok" }, { headers });
  }
  const started = Date.now();
  if ((await databaseMonitor().checkNow()) === null) {
    return Response.json({ status: "ok", database: "ok", latencyMs: Date.now() - started }, { headers });
  }
  // The reason (wrong password, missing migrations) is in the log, not in a public answer.
  return Response.json(
    { status: "error", database: "unreachable" },
    { status: 503, headers: { ...headers, "Retry-After": String(DATABASE_RETRY_AFTER_SECONDS) } },
  );
}
