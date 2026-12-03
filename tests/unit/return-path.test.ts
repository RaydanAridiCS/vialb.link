import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { safeReturnPath, withReturnPath } from "@/lib/return-path";
import { proxy } from "@/proxy";

describe("safeReturnPath", () => {
  it("keeps pages of the app, with their filters", () => {
    for (const path of ["/dashboard", "/dashboard/links?q=a&page=2", "/admin/users", "/invite/abc"]) {
      expect(safeReturnPath(path)).toBe(path);
    }
  });

  it("never leaves the site, or lands on anything else", () => {
    const bad = [
      "https://evil.example",
      "//evil.example",
      "/\\evil.example",
      "/dashboard\\..\\x",
      "/\t/evil.example",
      "/dashboard/../sign-in",
      "/dashboardx",
      "/some-short-code",
      "/api/auth/sign-out",
      "javascript:alert(1)",
      "/dashboard/" + "a".repeat(600),
      "",
      undefined,
      ["/dashboard"],
    ];
    for (const value of bad) expect(safeReturnPath(value), String(value)).toBe("/dashboard");
  });

  it("keeps sign-in addresses short when there is nothing special to return to", () => {
    expect(withReturnPath("/sign-in", "/dashboard")).toBe("/sign-in");
    expect(withReturnPath("/sign-in", "https://evil.example")).toBe("/sign-in");
    expect(withReturnPath("/sign-in", "/dashboard/links?q=a")).toBe(
      "/sign-in?next=%2Fdashboard%2Flinks%3Fq%3Da",
    );
  });

  it("the proxy passes the address on, and a visitor cannot set it themselves", () => {
    const response = proxy(
      new NextRequest("http://localhost:3000/dashboard/links?q=a&_rsc=1", {
        headers: { "x-return-path": "/admin" },
      }),
    );
    expect(response.headers.get("x-middleware-request-x-return-path")).toBe("/dashboard/links?q=a");
  });
});
