import { describe, expect, it } from "vitest";
import { completeUrl, hostOf, readTypedUrl } from "@/lib/typed-url";

describe("addresses as people type them", () => {
  it.each([
    ["example.com", "https://example.com"],
    ["  example.com/menu?x=1 ", "https://example.com/menu?x=1"],
    ["example.com:8080/menu", "https://example.com:8080/menu"],
    ["www.example.co.uk#top", "https://www.example.co.uk#top"],
    ["http://example.com", "http://example.com"],
    ["HTTPS://example.com", "HTTPS://example.com"],
    ["javascript:alert(1)", "javascript:alert(1)"],
    ["mailto:me@example.com", "mailto:me@example.com"],
    ["localhost:3000", "localhost:3000"],
    ["hello", "hello"],
    ["hello world.com", "hello world.com"],
    ["", ""],
  ])("%j becomes %j", (typed, complete) => {
    expect(completeUrl(typed)).toBe(complete);
  });

  it("reads an address only once there is one", () => {
    expect(readTypedUrl("exam")).toBeNull();
    expect(readTypedUrl("https://exam")).toBeNull();
    expect(readTypedUrl("javascript:alert(1)")).toBeNull();
    expect(readTypedUrl("example.com/a")).toBe("https://example.com/a");
    expect(hostOf("https://www.example.com/a")).toBe("example.com");
  });
});
