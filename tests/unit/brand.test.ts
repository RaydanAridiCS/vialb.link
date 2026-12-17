import { readFileSync } from "node:fs";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { faviconSvg, LOGO_ON, markSvg, wordmarkSvg } from "@/lib/brand";
import { notFoundHtml, unavailableHtml } from "@/lib/static-pages";
import manifest from "@/app/manifest";

const file = (path: string) => readFileSync(path, "utf8");

describe("logo files", () => {
  it("are what `pnpm run brand` writes today", () => {
    expect(file("src/app/icon.svg")).toBe(faviconSvg());
    expect(file("docs/brand/mark-light.svg")).toBe(`${markSvg(LOGO_ON.light)}\n`);
    expect(file("docs/brand/wordmark-dark.svg")).toBe(`${wordmarkSvg(LOGO_ON.dark)}\n`);
  });

  it("have the sizes the manifest promises", async () => {
    for (const icon of manifest().icons ?? []) {
      const { width, height } = await sharp(`public${icon.src}`).metadata();
      expect(`${width}x${height}`, icon.src).toBe(icon.sizes);
    }
    expect(await sharp("src/app/apple-icon.png").metadata()).toMatchObject({ width: 180, height: 180 });
  });

  it("include a favicon.ico with three sizes", () => {
    const ico = readFileSync("src/app/favicon.ico");
    expect(ico.readUInt16LE(2)).toBe(1);
    expect([0, 1, 2].map((index) => ico.readUInt8(6 + index * 16))).toEqual([16, 32, 48]);
  });
});

describe("pages without scripts", () => {
  it("show the logo, unless the operator has their own name or logo", () => {
    expect(unavailableHtml()).toContain('aria-label="Vialb"');
    expect(notFoundHtml("abc")).toContain('class="mark"');
    expect(notFoundHtml("abc", { brandName: "Acme" })).not.toContain('aria-label="Vialb"');
    const own = notFoundHtml("abc", { logoUrl: "https://a.example/l.png" });
    expect(own).toContain('class="logo"');
    expect(own).not.toContain('class="mark" role');
  });
});
