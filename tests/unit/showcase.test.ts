import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LinkMorph } from "@/features/showcase/link-morph";
import { arrive, part, steady } from "@/features/showcase/motion";
import { BioPhone } from "@/features/showcase/phone";
import { hostPicture, PICTURES } from "@/features/showcase/pictures";
import { QrCard } from "@/features/showcase/qr-card";
import { condense, ReportCard } from "@/features/showcase/report-card";
import { RollingNumber } from "@/features/showcase/rolling-number";
import { YOUR_PAGE, SAMPLE_PAGES } from "@/features/showcase/sample-pages";
import { Stage } from "@/features/showcase/stage";
import { handleProblem } from "@/lib/bio";
import { BIO_LOOKS, bioLook } from "@/lib/bio-looks";
import { BIO_MIN_CONTRAST, bioStyleSchema, resolveLook } from "@/lib/bio-style";
import { contrastRatio } from "@/lib/qr-options";

const SRC = join(process.cwd(), "src");

/** Files a module needs at run time: `import type` disappears in the build, so it does not count. */
function imports(file: string): string[] {
  const source = readFileSync(file, "utf8");
  return [
    ...source.matchAll(/^(?:import|export)\s+(?!type\b)[^;]*?from\s+"([^"]+)"|^import\s+"([^"]+)"/gm),
  ].map((match) => match[1] ?? match[2] ?? "");
}

function resolveFile(specifier: string, from: string): string | null {
  if (!specifier.startsWith("@/") && !specifier.startsWith(".")) return null;
  const base = specifier.startsWith("@/") ? join(SRC, specifier.slice(2)) : join(dirname(from), specifier);
  return (
    [base, `${base}.ts`, `${base}.tsx`, join(base, "index.ts")].find(
      (path) => /\.tsx?$/.test(path) && existsSync(path),
    ) ?? null
  );
}

describe("the showcase kit", () => {
  it("runs outside Next.js: nothing it needs comes from next, the server or the environment", () => {
    const folder = join(SRC, "features/showcase");
    const queue = readdirSync(folder).map((name) => join(folder, name));
    const seen = new Set(queue);
    const wrong: string[] = [];
    for (let file = queue.pop(); file; file = queue.pop()) {
      for (const specifier of imports(file)) {
        const where = `${relative(SRC, file)} needs ${specifier}`;
        if (
          /^(next|server-only|next-.*)(\/|$)/.test(specifier) ||
          /^@\/(server\/|lib\/env$)/.test(specifier)
        ) {
          wrong.push(where);
          continue;
        }
        const next = resolveFile(specifier, file);
        if (next && !seen.has(next)) {
          seen.add(next);
          queue.push(next);
        }
      }
    }
    expect(wrong).toEqual([]);
    // The walk really left the folder.
    expect([...seen].some((file) => file.endsWith("bio-page-layout.tsx"))).toBe(true);
  });

  it("draws the same moment the same way every time", () => {
    const stage = (progress: number) =>
      renderToStaticMarkup(
        createElement(Stage, {
          progress,
          phone: createElement(BioPhone, { page: YOUR_PAGE }),
          qr: createElement(QrCard, { value: "https://vialb.link/@maya", title: "Scan" }),
          report: createElement(ReportCard, {
            title: "spring",
            total: 1204,
            period: "30 days",
            values: [1, 4, 2, 9],
            sources: [{ name: "Instagram", clicks: 900 }],
          }),
        }),
      );
    expect(stage(0.4)).toBe(stage(0.4));
    expect(stage(0.4)).toContain("--p:0.4");
    expect(stage(0.4)).not.toContain("play-in");
    expect(stage(7)).toContain("--p:1");
  });

  it("types the long address, then leaves the short one", () => {
    const at = (progress: number) =>
      renderToStaticMarkup(
        createElement(LinkMorph, {
          longUrl: "example.com/a/very/long/path",
          host: "vialb.link",
          code: "go",
          progress,
        }),
      );
    // One drawing for every moment: only the number changes, so people and search engines always get the whole text.
    expect(at(0.1).replace("--p:0.1", "")).toBe(at(1).replace("--p:1", ""));
    expect(at(0.1)).toContain("example.com/a/very/long/path");
    expect(steady(0, 0.42)).toBe("clamp(0, (var(--p, 1) - 0) / 0.42, 1)");
  });

  it("rolls every digit to its place and reads as one number", () => {
    const html = renderToStaticMarkup(createElement(RollingNumber, { value: 2143 }));
    expect(html).toContain("2,143</span>");
    const columns = [...html.matchAll(/white-?space-pre[^>]*>([\d\s]+)</g)].map((match) =>
      match[1]?.trim().slice(-1),
    );
    expect(columns.join("")).toBe("2143");
  });

  it("keeps to the part of the sequence it is given", () => {
    expect(
      [part(0.1, 0.2, 0.6), part(0.4, 0.2, 0.6), part(0.9, 0.2, 0.6)].map((v) => Math.round(v * 10)),
    ).toEqual([0, 5, 10]);
    expect(arrive(0, 1, { rotate: -4 }).transform).toContain("rotate(-4deg)");
  });

  it("shortens a series without losing its size", () => {
    expect(condense([1, 2, 3], 5)).toEqual([1, 2, 3]);
    expect(condense([1, 3, 5, 7], 2)).toEqual([2, 6]);
  });

  it("writes a site's name into a picture as text, whatever it contains", () => {
    const svg = decodeURIComponent(hostPicture("<script>.example")).split(",").slice(1).join(",");
    expect(svg).not.toContain("<script>");
    expect(decodeURIComponent(hostPicture(`${"a".repeat(60)}.example`))).toContain("…");
  });
});

describe("ready-made looks", () => {
  it.each(BIO_LOOKS.map((look) => [look.id, look] as const))("%s can be saved and read", (_id, look) => {
    expect(bioStyleSchema.safeParse(look.style).success).toBe(true);
    const drawn = resolveLook(look.theme, look.style, false);
    expect(contrastRatio(drawn.fg, drawn.bg)).toBeGreaterThanOrEqual(BIO_MIN_CONTRAST);
    expect(contrastRatio(drawn.muted, drawn.bg)).toBeGreaterThanOrEqual(BIO_MIN_CONTRAST);
    expect(contrastRatio(drawn.buttonFg, drawn.button)).toBeGreaterThanOrEqual(BIO_MIN_CONTRAST);
    expect(contrastRatio(drawn.accentFg, drawn.accent)).toBeGreaterThanOrEqual(BIO_MIN_CONTRAST);
  });

  it("have their own names", () => {
    expect(new Set(BIO_LOOKS.map((look) => look.id)).size).toBe(BIO_LOOKS.length);
    expect(new Set(BIO_LOOKS.map((look) => look.label)).size).toBe(BIO_LOOKS.length);
    expect(bioLook("nothing")).toBeNull();
  });

  it("are shown on example pages whose addresses could exist, except the one in our QR codes", () => {
    for (const page of SAMPLE_PAGES.filter((sample) => sample !== YOUR_PAGE))
      expect(handleProblem(page.handle), page.handle).toBeNull();
    expect(handleProblem(YOUR_PAGE.handle)).toContain("reserved");
  });
});

describe("example photos", () => {
  it("are all there, small, and listed with where they come from", () => {
    const list = readFileSync("docs/example-photos.md", "utf8");
    const files = readdirSync("public/examples");
    expect(files.sort()).toEqual(
      Object.values(PICTURES)
        .map((address) => address.replace("/examples/", ""))
        .sort(),
    );
    for (const file of files) {
      expect(statSync(`public/examples/${file}`).size, file).toBeLessThan(40_000);
      expect(list).toContain(`\`${file}\``);
    }
  });
});
