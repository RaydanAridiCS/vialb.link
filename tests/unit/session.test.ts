import { APIError } from "better-auth/api";
import { describe, expect, it, vi } from "vitest";
import { getSession } from "@/server/auth/session";

const { ask } = vi.hoisted(() => ({ ask: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: async () => new Headers(), cookies: async () => new Map() }));
vi.mock("@/server/container", () => ({ getContainer: () => ({}) }));
vi.mock("@/server/auth/auth", () => ({ auth: { api: { getSession: ask } } }));

describe("getSession", () => {
  it("treats a refused session as signed out", async () => {
    ask.mockRejectedValueOnce(new APIError("UNAUTHORIZED"));
    expect(await getSession()).toBeNull();
    ask.mockResolvedValueOnce(null);
    expect(await getSession()).toBeNull();
  });

  it("does not sign people out when the database is down", async () => {
    ask.mockRejectedValueOnce(new APIError("INTERNAL_SERVER_ERROR"));
    await expect(getSession()).rejects.toThrow();
    ask.mockRejectedValueOnce(new Error("ECONNREFUSED"));
    await expect(getSession()).rejects.toThrow("ECONNREFUSED");
  });
});
