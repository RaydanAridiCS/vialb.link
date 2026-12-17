/**
 * Tells "the database cannot be used right now" apart from every other error. Pure and dependency-free: the
 * migration runner, the server and the tests share it.
 */

/** Why the database cannot be used, in the words the log and the terminal use. */
export type DatabaseProblem = "unreachable" | "refused" | "missing" | "busy" | "outdated";

/** Node and postgres.js: nobody answered, or the connection went away. */
const CONNECTION_CODES = new Set([
  "ECONNREFUSED",
  "ECONNRESET",
  "ENOTFOUND",
  "EAI_AGAIN",
  "ETIMEDOUT",
  "EHOSTUNREACH",
  "ENETUNREACH",
  "EPIPE",
  "CONNECT_TIMEOUT",
  "CONNECTION_CLOSED",
  "CONNECTION_DESTROYED",
  "CONNECTION_ENDED",
]);

/** PostgreSQL answered, and said no. See "PostgreSQL Error Codes" in its manual. */
const SQLSTATES: Record<string, DatabaseProblem> = {
  "28000": "refused", // invalid_authorization_specification
  "28P01": "refused", // invalid_password
  "3D000": "missing", // invalid_catalog_name
  "53300": "busy", // too_many_connections
  "57P01": "unreachable", // admin_shutdown
  "57P02": "unreachable", // crash_shutdown
  "57P03": "unreachable", // cannot_connect_now
  "42P01": "outdated", // undefined_table: migrations have not run yet
  "42703": "outdated", // undefined_column: the same
};

function codeOf(error: unknown): string | null {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === "string" ? code : null;
}

/** Looks through `cause` as well, because Drizzle wraps what the driver throws. `null` for any other error. */
export function databaseProblem(error: unknown): DatabaseProblem | null {
  let current: unknown = error;
  for (let depth = 0; depth < 5 && typeof current === "object" && current !== null; depth++) {
    const code = codeOf(current);
    if (code !== null) {
      if (CONNECTION_CODES.has(code)) return "unreachable";
      const problem = SQLSTATES[code];
      if (problem) return problem;
    }
    // Several addresses for one name fail together as an AggregateError.
    const inner = (current as { errors?: unknown }).errors;
    if (Array.isArray(inner)) {
      for (const item of inner) {
        const problem = databaseProblem(item);
        if (problem) return problem;
      }
    }
    current = (current as { cause?: unknown }).cause;
  }
  return null;
}

/** Host and port only: never the user, the password or the query of the connection string. */
export function databaseAddress(url: string | undefined): string {
  try {
    const { hostname, port } = new URL(url ?? "");
    return hostname ? `${hostname}:${port || "5432"}` : "an unknown address";
  } catch {
    return "an unknown address";
  }
}

const EXPLANATION: Record<DatabaseProblem, (address: string) => string> = {
  unreachable: (address) => `No database answers at ${address}.`,
  refused: (address) =>
    `The database at ${address} refused the user name or password. Another project's PostgreSQL may be using that port.`,
  missing: (address) => `The server at ${address} has no database with the name in DATABASE_URL.`,
  busy: (address) => `The database at ${address} has no free connections.`,
  outdated: (address) => `The database at ${address} is missing migrations.`,
};

/** One line for the log: what is wrong, and where. */
export function explainDatabaseProblem(problem: DatabaseProblem, url: string | undefined): string {
  return EXPLANATION[problem](databaseAddress(url));
}
