import { databaseProblem, type DatabaseProblem } from "@/lib/db-errors";
import { currentDatabaseProblem, setDatabaseProblem } from "@/lib/db-status";

const TIMEOUT_MS = 3_000;
/** A slow answer may only mean a busy minute, so it has to happen twice. */
const SLOW_CHECKS_BEFORE_DOWN = 2;

export interface DatabaseMonitorDeps {
  /** Resolves with the number of migrations applied, or `null` when the database does not keep count. */
  check: () => Promise<number | null>;
  expectedMigrations: number;
  onChange?: (problem: DatabaseProblem | null) => void;
  timeoutMs?: number;
}

/** Asks the database one cheap question now and then, and keeps {@link currentDatabaseProblem} right. */
export class DatabaseMonitor {
  private slowChecks = 0;
  private running: Promise<DatabaseProblem | null> | null = null;

  constructor(private readonly deps: DatabaseMonitorDeps) {}

  /** One check. Overlapping calls share it. */
  checkNow(): Promise<DatabaseProblem | null> {
    this.running ??= this.run().finally(() => {
      this.running = null;
    });
    return this.running;
  }

  private async run(): Promise<DatabaseProblem | null> {
    const before = currentDatabaseProblem();
    const found = await this.ask();
    if (found === "slow") {
      this.slowChecks += 1;
      if (this.slowChecks < SLOW_CHECKS_BEFORE_DOWN) return before;
    } else {
      this.slowChecks = 0;
    }
    const problem = found === "slow" ? "unreachable" : found;
    if (problem !== before) {
      setDatabaseProblem(problem);
      this.deps.onChange?.(problem);
    }
    return problem;
  }

  private async ask(): Promise<DatabaseProblem | "slow" | null> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tooSlow = new Promise<"slow">((resolve) => {
      timer = setTimeout(() => resolve("slow"), this.deps.timeoutMs ?? TIMEOUT_MS);
    });
    try {
      const applied = await Promise.race([this.deps.check(), tooSlow]);
      if (applied === "slow") return "slow";
      return applied !== null && applied < this.deps.expectedMigrations ? "outdated" : null;
    } catch (error) {
      // Anything else (a bug, a permission) is for the request that runs into it to report.
      return databaseProblem(error);
    } finally {
      clearTimeout(timer);
    }
  }
}
