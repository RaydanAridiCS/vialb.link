/**
 * Applies committed SQL migrations (drizzle-kit generate output).
 *
 * Runs on container start before `server.js`. A Postgres advisory lock makes
 * it safe when several replicas start at once: one migrates, the others wait
 * and then find nothing left to do.
 *
 *   pnpm run db:migrate                 (local)
 *   node migrate.cjs                    (Docker, bundled by esbuild)
 *   node migrate.cjs --keep-trying      (waits for the database for as long as it takes)
 *
 * A database that cannot be used is tried again for MIGRATE_WAIT_SECONDS (default 30), then the exit code is 75
 * ("try again later"). Any other failure, such as a migration that does not apply, exits with 1 at once.
 */
import path from "node:path";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import { databaseProblem, explainDatabaseProblem, type DatabaseProblem } from "../src/lib/db-errors";

const LOCK_KEY = 7_311_942_001; // arbitrary, stable advisory-lock id for Vialb
const EXIT_TRY_LATER = 75; // EX_TEMPFAIL in sysexits.h
const RETRY_MS = 2_000;

/** Not "outdated": a missing table in the middle of a migration is that migration's own failure. */
function waitable(error: unknown): Exclude<DatabaseProblem, "outdated"> | null {
  const problem = databaseProblem(error);
  return problem === "outdated" ? null : problem;
}

async function applyMigrations(url: string) {
  const migrationsFolder =
    process.env.MIGRATIONS_DIR ?? path.resolve(process.cwd(), "src/server/db/migrations");

  // A single connection so the advisory lock and the migration share a session.
  const sql = postgres(url, { max: 1, connect_timeout: 5, onnotice: () => {} });
  try {
    await sql`select pg_advisory_lock(${LOCK_KEY})`;
    console.log(`[migrate] applying migrations from ${migrationsFolder}`);
    await migrate(drizzle(sql), { migrationsFolder });
    console.log("[migrate] database is up to date");
    await sql`select pg_advisory_unlock(${LOCK_KEY})`.catch(() => {});
  } finally {
    // Closing the session frees the lock too, whatever happened above.
    await sql.end({ timeout: 5 }).catch(() => {});
  }
}

async function main() {
  const url = process.env.DATABASE_URL;
  // Said here, without the address: the error Node raises for a malformed one quotes it, password included.
  if (!url || !/^postgres(ql)?:$/.test(URL.parse(url)?.protocol ?? "")) {
    const fault = url ? "is not a PostgreSQL address" : "is not set";
    console.error(`[migrate] DATABASE_URL ${fault}. Expected postgres://user:password@host:5432/database`);
    process.exit(1);
  }
  const seconds = Number(process.env.MIGRATE_WAIT_SECONDS ?? 30);
  const forever = process.argv.includes("--keep-trying");
  const deadline = Date.now() + (Number.isFinite(seconds) ? seconds : 30) * 1000;

  let reported: DatabaseProblem | null = null;
  for (;;) {
    try {
      return await applyMigrations(url);
    } catch (error) {
      const problem = waitable(error);
      if (problem === null) throw error;
      if (problem !== reported) {
        reported = problem;
        console.error(
          `[migrate] ${explainDatabaseProblem(problem, url)} Trying again every ${RETRY_MS / 1000} seconds.`,
        );
      }
      if (!forever && Date.now() + RETRY_MS > deadline) {
        console.error("[migrate] giving up for now");
        process.exit(EXIT_TRY_LATER);
      }
      await new Promise((resolve) => setTimeout(resolve, RETRY_MS));
    }
  }
}

main().catch((error: unknown) => {
  console.error("[migrate] failed:", error);
  process.exit(1);
});
