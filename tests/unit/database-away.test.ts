import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { databaseAddress, databaseProblem, explainDatabaseProblem } from "@/lib/db-errors";
import { assertDatabase, currentDatabaseProblem, needsDatabase, setDatabaseProblem } from "@/lib/db-status";
import { proxy } from "@/proxy";
import { DatabaseMonitor } from "@/server/db/database-monitor";
import { actionError, mapError } from "@/server/http/error-mapper";

const refused = () => Object.assign(new Error("connect ECONNREFUSED"), { code: "ECONNREFUSED" });
const get = (pathname: string, headers: Record<string, string> = {}) =>
  proxy(new NextRequest(`http://localhost:3000${pathname}`, { headers }));

afterEach(() => setDatabaseProblem(null));

describe("databaseProblem", () => {
  it("recognises a database that cannot be used, also behind the errors that wrap it", () => {
    expect(databaseProblem(refused())).toBe("unreachable");
    expect(databaseProblem(new Error("Failed query", { cause: refused() }))).toBe("unreachable");
    expect(databaseProblem(new AggregateError([refused(), refused()]))).toBe("unreachable");
    expect(databaseProblem({ code: "28P01" })).toBe("refused");
    expect(databaseProblem({ code: "3D000" })).toBe("missing");
    expect(databaseProblem({ code: "42P01" })).toBe("outdated");
  });

  it("leaves every other error alone", () => {
    expect(databaseProblem(new Error("boom"))).toBeNull();
    expect(databaseProblem({ code: "23505" })).toBeNull();
    expect(databaseProblem(null)).toBeNull();
    const loop: { cause?: unknown } = {};
    loop.cause = loop;
    expect(databaseProblem(loop)).toBeNull();
  });

  it("names the host and port, and never the password", () => {
    const url = "postgres://vialb:hunter2@db.internal:6000/vialb?sslmode=require";
    expect(databaseAddress(url)).toBe("db.internal:6000");
    expect(databaseAddress("postgres://u:p@db/x")).toBe("db:5432");
    expect(databaseAddress(undefined)).toBe("an unknown address");
    for (const problem of ["unreachable", "refused", "missing", "busy", "outdated"] as const) {
      const text = explainDatabaseProblem(problem, url);
      expect(text).toContain("db.internal:6000");
      expect(text).not.toMatch(/hunter2|vialb:/);
    }
  });
});

describe("needsDatabase", () => {
  it("lets through what works without it", () => {
    for (const path of [
      "/",
      "/demo",
      "/terms",
      "/robots.txt",
      "/sitemap.xml",
      "/opengraph-image",
      "/docs/api",
      "/api/health",
      "/api/v1/openapi.json",
      "/api/convert/snippet.js",
    ]) {
      expect(needsDatabase(path, false), path).toBe(false);
    }
  });

  it("stops what is useless without it", () => {
    for (const path of [
      "/dashboard",
      "/dashboard/links",
      "/admin",
      "/sign-in",
      "/sign-up",
      "/@maya",
      "/p/abc",
      "/stats/token",
      "/abc1234/qr",
      "/abc1234/card",
      "/api/v1/links",
      "/api/auth/get-session",
    ]) {
      expect(needsDatabase(path, false), path).toBe(true);
    }
    expect(needsDatabase("/abc1234", true)).toBe(true);
  });
});

describe("requests while the database is away", () => {
  it("answer 503 with Retry-After at once", async () => {
    setDatabaseProblem("unreachable");
    for (const path of ["/abc1234", "/@maya", "/sign-in", "/dashboard/links"]) {
      const response = get(path);
      expect(response.status, path).toBe(503);
      expect(response.headers.get("retry-after")).toBe("30");
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect(response.headers.get("content-security-policy")).toContain("default-src 'none'");
      expect(await response.text()).toContain("Back in a moment");
    }
    const api = get("/api/v1/links");
    expect(api.status).toBe(503);
    expect(await api.json()).toMatchObject({ error: { code: "UNAVAILABLE" } });
  });

  it("do not touch public pages or a form being sent", () => {
    setDatabaseProblem("unreachable");
    expect(get("/").status).toBe(200);
    expect(get("/demo").status).toBe(200);
    expect(get("/dashboard/links/new", { "next-action": "abc" }).status).toBe(200);
  });

  it("work again as soon as it is back", () => {
    setDatabaseProblem("unreachable");
    expect(() => assertDatabase()).toThrow(/not available/);
    setDatabaseProblem(null);
    expect(() => assertDatabase()).not.toThrow();
    expect(get("/abc1234").status).toBe(200);
  });

  it("explain themselves in the API and in forms", () => {
    const error = new Error("Failed query", { cause: refused() });
    expect(mapError(error)).toMatchObject({ status: 503, headers: { "Retry-After": "30" } });
    expect(actionError(error).message).toMatch(/Nothing you typed is lost/);
    expect(mapError(new Error("boom")).status).toBe(500);
  });
});

describe("DatabaseMonitor", () => {
  it("notices an outage and the recovery, and reports each once", async () => {
    const onChange = vi.fn();
    const check = vi.fn<() => Promise<number | null>>().mockRejectedValue(refused());
    const monitor = new DatabaseMonitor({ check, expectedMigrations: 3, onChange });
    await monitor.checkNow();
    await monitor.checkNow();
    expect(currentDatabaseProblem()).toBe("unreachable");
    check.mockResolvedValue(3);
    await monitor.checkNow();
    expect(currentDatabaseProblem()).toBeNull();
    expect(onChange.mock.calls).toEqual([["unreachable"], [null]]);
  });

  it("keeps people out until the migrations have run", async () => {
    let applied: number | null = 2;
    const monitor = new DatabaseMonitor({ check: () => Promise.resolve(applied), expectedMigrations: 3 });
    expect(await monitor.checkNow()).toBe("outdated");
    applied = 3;
    expect(await monitor.checkNow()).toBeNull();
    // Newer than this build: a rolling update, where the old version has to keep working.
    applied = 4;
    expect(await monitor.checkNow()).toBeNull();
    // Set up without the migration history.
    applied = null;
    expect(await monitor.checkNow()).toBeNull();
  });

  it("forgives one slow answer, not two", async () => {
    const monitor = new DatabaseMonitor({
      check: () => new Promise(() => {}),
      expectedMigrations: 1,
      timeoutMs: 5,
    });
    expect(await monitor.checkNow()).toBeNull();
    expect(await monitor.checkNow()).toBe("unreachable");
  });

  it("does not blame the database for other errors", async () => {
    const monitor = new DatabaseMonitor({
      check: () => Promise.reject(new Error("bug")),
      expectedMigrations: 1,
    });
    expect(await monitor.checkNow()).toBeNull();
  });
});
