import jsQR from "jsqr";
import QRCode from "qrcode";
import sharp from "sharp";
import { beforeAll, describe, expect, it } from "vitest";
import { apiCreateLinkSchema, apiUpdateLinkSchema, toUpdateCommand } from "@/features/links/api-schemas";
import { alignmentCentres, composeQrSvg, logoModules } from "@/lib/qr-svg";
import { QR_SHAPES, type QrDesign } from "@/lib/qr-options";
import { ValidationError } from "@/server/errors";
import { qrOptionsFromQuery } from "@/server/http/qr-query";
import { buildFixture, users } from "../support/fixtures";

const design = (over: Partial<QrDesign> = {}): QrDesign => ({
  fg: "#0E3B2E",
  bg: "#FFFFFF",
  ecc: "M",
  frame: "none",
  frameText: null,
  ...over,
});

/** What a phone would read from the picture, or `null`. */
async function scan(picture: string | Uint8Array): Promise<string | null> {
  const input = typeof picture === "string" ? Buffer.from(picture) : picture;
  const { data, info } = await sharp(input).flatten({ background: "#fff" }).ensureAlpha().raw().toBuffer({
    resolveWithObject: true,
  });
  return jsQR(new Uint8ClampedArray(data), info.width, info.height)?.data ?? null;
}

/** A busy logo with dark and light parts, the hardest kind for a scanner. */
async function logoFile(size = 256): Promise<Buffer> {
  return sharp(
    Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><rect width="100%" height="100%" fill="#12201b"/><circle cx="50%" cy="50%" r="35%" fill="#fff"/><circle cx="50%" cy="50%" r="18%" fill="#a3262a"/></svg>`,
    ),
  )
    .png()
    .toBuffer();
}

const TEXTS = [
  "https://vialb.link/a1b",
  "https://vialb.link/menu",
  "https://vialb.link/launch-2026",
  "https://links.a-longer-domain.example/spring-collection-blue-running-shoes-42",
  `https://shop.example/${"path/".repeat(30)}`,
];

describe("QR shapes and logos", () => {
  let logo: string;
  beforeAll(async () => {
    logo = `data:image/png;base64,${(await logoFile()).toString("base64")}`;
  });

  it("every shape scans, with and without a logo and a badge, for short and long addresses", async () => {
    for (const text of TEXTS) {
      for (const shape of QR_SHAPES) {
        for (const over of [{}, { logo }, { logo, frame: "badge" as const }]) {
          // A download at full size has wide gaps between dots, which is what trips readers.
          for (const pixelWidth of [480, 1024]) {
            const svg = composeQrSvg(text, design({ shape, ...over }), { pixelWidth });
            const what = `${shape} ${Object.keys(over).join("+")} ${pixelWidth}px ${text}`;
            expect(await scan(svg), what).toBe(text);
          }
        }
      }
    }
  }, 60_000);

  it("uses the strongest correction and enough room for a logo, whatever was asked for", () => {
    const side = (svg: string) => Number(/viewBox="0 0 (\d+)/.exec(svg)?.[1]) - 4;
    const text = TEXTS[0] ?? "";
    expect(side(composeQrSvg(text, design({ ecc: "L", logo })))).toBeGreaterThanOrEqual(33);
    expect(side(composeQrSvg(text, design({ ecc: "L" })))).toBeLessThan(33);
    const long = TEXTS[3] ?? "";
    expect(side(composeQrSvg(long, design({ ecc: "L", logo })))).toBe(
      QRCode.create(long, { errorCorrectionLevel: "H" }).modules.size,
    );
    for (let size = 33; size <= 177; size += 4) {
      const clear = logoModules(size);
      expect(clear % 2).toBe(1);
      expect((clear * clear) / (size * size)).toBeLessThan(0.08);
    }
  });

  it("knows where the smaller squares are in every size of code", () => {
    for (let version = 1; version <= 40; version++) {
      const { modules } = QRCode.create("a", { errorCorrectionLevel: "L", version });
      const centres = alignmentCentres(modules.size);
      expect(centres).toHaveLength(version === 1 ? 0 : (Math.floor(version / 7) + 2) ** 2 - 3);
      for (const [x, y] of centres) {
        for (let dx = -2; dx <= 2; dx++) {
          for (let dy = -2; dy <= 2; dy++) {
            const ring = Math.max(Math.abs(dx), Math.abs(dy));
            expect(Boolean(modules.get(y + dy, x + dx)), `version ${version}`).toBe(ring !== 1);
          }
        }
      }
    }
  });

  it("writes the logo's address as text, never as markup", () => {
    const svg = composeQrSvg("https://a.example", design({ logo: 'data:x"><script>' }));
    expect(svg).not.toContain("<script");
  });

  it("draws the uploaded logo into both files, and leaves it out when asked or gone", async () => {
    const f = buildFixture();
    const { id } = await f.media.upload(users.alice, "logo", new Uint8Array(await logoFile()));
    const { link } = await f.links.create(
      users.alice,
      { destinationUrl: "https://shop.example/", qrShape: "dots", qrLogoId: id },
      { ip: null },
    );
    expect(link).toMatchObject({ qrShape: "dots", qrLogoId: id, qrLogoUrl: `/api/media/${id}` });

    const svg = String((await f.qr.forOwnedLink(users.alice, link.id, "svg")).body);
    expect(svg).toContain('href="data:image/png;base64,');
    const png = (await f.qr.forOwnedLink(users.alice, link.id, "png", { size: 512 })).body as Uint8Array;
    expect(await scan(png)).toBe(link.shortUrl);
    expect((await sharp(png).metadata()).width).toBe(512);

    const without = await f.qr.forOwnedLink(users.alice, link.id, "svg", { logoId: "none", shape: "square" });
    expect(String(without.body)).not.toContain("<image");
    const gone = await f.qr.render("https://a.example", "svg", {
      logoId: "0197a000-0000-7000-8000-000000000000",
    });
    expect(String(gone.body)).not.toContain("<image");
    await expect(f.qr.render("x", "svg", { logoId: "../../etc" })).rejects.toBeInstanceOf(ValidationError);
    await expect(f.qr.render("x", "svg", { shape: "hearts" })).rejects.toBeInstanceOf(ValidationError);

    const updated = await f.links.update(users.alice, link.id, { qrLogoId: null });
    expect(updated).toMatchObject({ qrShape: "dots", qrLogoId: null, qrLogoUrl: null });
  });

  it("only takes a logo uploaded for this, in the link's own workspace", async () => {
    const f = buildFixture();
    const file = new Uint8Array(await logoFile());
    const avatar = await f.media.upload(users.alice, "avatar", file);
    const bobs = await f.media.upload(users.bob, "logo", file);
    for (const qrLogoId of [avatar.id, bobs.id, "0197a000-0000-7000-8000-000000000000"]) {
      await expect(
        f.links.create(users.alice, { destinationUrl: "https://a.example/", qrLogoId }, { ip: null }),
      ).rejects.toThrow("This logo is no longer available");
    }
  });

  it("is part of the API and of the download address", () => {
    const id = "0197a000-0000-7000-8000-000000000000";
    expect(
      apiCreateLinkSchema.safeParse({ url: "https://a.example", qrShape: "dots", qrLogoId: id }).success,
    ).toBe(true);
    expect(apiCreateLinkSchema.safeParse({ url: "https://a.example", qrShape: "hearts" }).success).toBe(
      false,
    );
    expect(toUpdateCommand(apiUpdateLinkSchema.parse({ qrLogoId: null }))).toMatchObject({ qrLogoId: null });
    expect(qrOptionsFromQuery(new URLSearchParams("shape=rounded&logo=none"))).toMatchObject({
      shape: "rounded",
      logoId: "none",
    });
  });
});
