import "server-only";
import postgres from "postgres";
import { explainDatabaseProblem } from "@/lib/db-errors";
import { env } from "@/lib/env";
import { logger } from "@/lib/logger";
import { DatabaseMonitor } from "./database-monitor";
import journal from "./migrations/meta/_journal.json";

const UP_INTERVAL_MS = 10_000;
const DOWN_INTERVAL_MS = 2_000;

declare global {
  var __vialbDatabaseMonitor: DatabaseMonitor | undefined;
  var __vialbDatabaseMonitorStarted: boolean | undefined;
}

function createMonitor(): DatabaseMonitor {
  // Its own connection, so a full pool is not mistaken for a database that is gone.
  const sql = postgres(env.DATABASE_URL, {
    max: 1,
    prepare: false,
    connect_timeout: 3,
    backoff: () => 0,
    onnotice: () => {},
  });
  return new DatabaseMonitor({
    expectedMigrations: journal.entries.length,
    check: async () => {
      const [tables] = await sql<{ history: string | null; links: string | null }[]>`
        select to_regclass('drizzle.__drizzle_migrations')::text as history, to_regclass('public.links')::text as links`;
      if (!tables?.history) return tables?.links ? null : 0;
      const [row] = await sql<
        { applied: number }[]
      >`select count(*)::int as applied from drizzle.__drizzle_migrations`;
      return row?.applied ?? 0;
    },
    onChange: (problem) => {
      if (problem === null) {
        logger.info("The database is available again");
        return;
      }
      const fix =
        env.NODE_ENV === "production"
          ? "Public pages keep working; everything else answers 503 until it is back."
          : problem === "outdated"
            ? "Run `pnpm run db:migrate`."
            : "Public pages work without it. To start Vialb's own: `docker compose -f docker-compose.dev.yml up -d` (POSTGRES_PORT=5433 in front when 5432 is taken), and use the same port in DATABASE_URL.";
      logger.error(`${explainDatabaseProblem(problem, env.DATABASE_URL)} ${fix}`);
    },
  });
}

export function databaseMonitor(): DatabaseMonitor {
  globalThis.__vialbDatabaseMonitor ??= createMonitor();
  return globalThis.__vialbDatabaseMonitor;
}

/** Starts checking, once per server process. Often while it is down, so people get back in quickly. */
export function startDatabaseMonitor(): void {
  if (globalThis.__vialbDatabaseMonitorStarted) return;
  globalThis.__vialbDatabaseMonitorStarted = true;
  const monitor = databaseMonitor();
  const loop = async () => {
    const problem = await monitor.checkNow();
    setTimeout(() => void loop(), problem === null ? UP_INTERVAL_MS : DOWN_INTERVAL_MS).unref();
  };
  void loop();
}
