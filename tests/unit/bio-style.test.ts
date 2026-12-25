import { describe, expect, it } from "vitest";
import {
  BIO_MIN_CONTRAST,
  bioStyleSchema,
  colorsOfPalette,
  DEFAULT_BIO_STYLE,
  readBioStyle,
  resolveLook,
  veilFor,
} from "@/lib/bio-style";
import { PALETTE_KEYS, PALETTES } from "@/lib/palettes";
import { contrastRatio } from "@/lib/qr-options";
import { mixHex } from "@/lib/social-card";

const own = {
  background: "#ffffff",
  text: "#222222",
  button: "#003366",
  buttonText: "#ffffff",
  accent: "#ffee00",
};

describe("bio page style", () => {
  it.each(PALETTE_KEYS)("keeps the %s palette exactly as it was when nothing was chosen", (key) => {
    const look = resolveLook(key, readBioStyle(null), false);
    const p = PALETTES[key];
    expect(look).toMatchObject({
      bg: p.bg,
      fg: p.fg,
      muted: p.muted,
      button: p.button,
      buttonFg: p.buttonFg,
    });
    expect(look).toMatchObject({ buttons: "filled", header: "avatar", socials: "top", veil: null });
    expect(look.accentFg).toBe(p.bg);
  });

  it("sets the page apart from what is around it on a wide screen, whatever the colours", () => {
    for (const key of PALETTE_KEYS) {
      const look = resolveLook(key, DEFAULT_BIO_STYLE, false);
      expect(contrastRatio(look.surround, look.bg)).toBeGreaterThan(1.1);
    }
    const look = resolveLook("paper", bioStyleSchema.parse({ ...DEFAULT_BIO_STYLE, colors: own }), false);
    expect(contrastRatio(look.surround, look.bg)).toBeGreaterThan(1.1);
  });

  it("accepts a palette's own colours as a starting point", () => {
    for (const key of PALETTE_KEYS) {
      expect(bioStyleSchema.safeParse({ ...DEFAULT_BIO_STYLE, colors: colorsOfPalette(key) }).success).toBe(
        true,
      );
    }
  });

  it("refuses colours people could not read, and says which one", () => {
    const pale = bioStyleSchema.safeParse({ ...DEFAULT_BIO_STYLE, colors: { ...own, text: "#bbbbbb" } });
    expect(pale.error?.issues[0]).toMatchObject({ path: ["colors", "text"] });
    const button = bioStyleSchema.safeParse({
      ...DEFAULT_BIO_STYLE,
      colors: { ...own, buttonText: "#113366" },
    });
    expect(button.error?.issues[0]).toMatchObject({ path: ["colors", "buttonText"] });
  });

  it.each([
    ["a name", "red"],
    ["a short code", "#fff"],
    ["css", "#ffffff;background:url(//evil.example)"],
  ])("refuses %s as a colour", (_what, value) => {
    expect(
      bioStyleSchema.safeParse({ ...DEFAULT_BIO_STYLE, colors: { ...own, background: value } }).success,
    ).toBe(false);
  });

  it("refuses unknown settings instead of storing them", () => {
    expect(bioStyleSchema.safeParse({ ...DEFAULT_BIO_STYLE, css: "x" }).success).toBe(false);
    expect(bioStyleSchema.safeParse({ ...DEFAULT_BIO_STYLE, font: "comic" }).success).toBe(false);
  });

  it("falls back to the default for a stored style it does not understand", () => {
    expect(readBioStyle({ from: "the future" })).toEqual(DEFAULT_BIO_STYLE);
    expect(readBioStyle("x")).toEqual(DEFAULT_BIO_STYLE);
  });

  it("derives quiet text and text on the accent that can be read", () => {
    for (const colors of [own, { ...own, text: "#767676" }, { ...own, accent: "#777777" }]) {
      const style = readBioStyle({ ...DEFAULT_BIO_STYLE, colors });
      const look = resolveLook("paper", style, false);
      expect(contrastRatio(look.muted, look.bg)).toBeGreaterThanOrEqual(BIO_MIN_CONTRAST);
      expect(contrastRatio(look.accentFg, look.accent)).toBeGreaterThanOrEqual(BIO_MIN_CONTRAST);
    }
  });

  it("covers a background picture enough for its worst pixel, whatever the colours", () => {
    const pairs: [string, string][] = PALETTE_KEYS.map((key) => [PALETTES[key].fg, PALETTES[key].bg]);
    for (const [text, background] of [...pairs, ["#767676", "#FFFFFF"], ["#000000", "#808080"]] as const) {
      const opacity = veilFor(text, background);
      for (const pixel of ["#000000", "#FFFFFF"]) {
        expect(contrastRatio(text, mixHex(background, pixel, 1 - opacity))).toBeGreaterThanOrEqual(4.5);
      }
    }
    // The ready-made palettes leave some of the picture to see.
    for (const [text, background] of pairs) expect(veilFor(text, background)).toBeLessThanOrEqual(0.85);
  });

  it("gives buttons a hard shadow that can be told apart from them", () => {
    expect(resolveLook("paper", DEFAULT_BIO_STYLE, false).shadow).toBe(PALETTES.paper.accent);
    const colors = { ...own, button: "#003366", text: "#222222" };
    const pale = { ...colors, button: "#DDEEFF", buttonText: "#000000" };
    expect(resolveLook("paper", readBioStyle({ ...DEFAULT_BIO_STYLE, colors: pale }), false).shadow).toBe(
      "#222222",
    );
  });

  it("uses the checked text colour for everything on a veil, and no veil under a card", () => {
    expect(resolveLook("forest", DEFAULT_BIO_STYLE, true)).toMatchObject({ muted: PALETTES.forest.fg });
    expect(resolveLook("forest", { ...DEFAULT_BIO_STYLE, panel: "card" }, true)).toMatchObject({
      muted: PALETTES.forest.muted,
      veil: null,
    });
  });
});
