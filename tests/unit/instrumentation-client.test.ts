// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

describe("instrumentation-client", () => {
  const before = (globalThis as Record<string, unknown>).__zod_globalConfig;
  beforeAll(() => vi.resetModules());
  afterAll(() => {
    (globalThis as Record<string, unknown>).__zod_globalConfig = before;
  });

  it("sets what Zod reads, so that no page tries to compile code the security policy forbids", async () => {
    await import("@/instrumentation-client");
    const { config } = await import("zod");
    expect(config().jitless).toBe(true);
  });
});
