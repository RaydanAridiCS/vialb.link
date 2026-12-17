/**
 * Writes every logo file from `src/lib/brand.ts`: the icons the site serves, and the files for social profiles in
 * `docs/brand`. Run `pnpm run brand` after changing the logo; a unit test notices when the files are out of date.
 */
import { mkdir, writeFile } from "node:fs/promises";
import sharp from "sharp";
import { BRAND_COLORS, faviconSvg, LOGO_ON, markSvg, tileSvg, WORDMARK, wordmarkSvg } from "../src/lib/brand";

const png = (svg: string, width: number, height = width) =>
  sharp(Buffer.from(svg), { density: 600 })
    .resize(width, height, { fit: "contain", background: "#0000" })
    .png({ compressionLevel: 9 })
    .toBuffer();

/** An .ico file is a small directory followed by the pictures; every current reader accepts PNG ones. */
function ico(images: { size: number; data: Buffer }[]): Buffer {
  const header = Buffer.alloc(6 + images.length * 16);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, data }, index) => {
    const at = 6 + index * 16;
    header.writeUInt8(size, at);
    header.writeUInt8(size, at + 1);
    header.writeUInt16LE(1, at + 4);
    header.writeUInt16LE(32, at + 6);
    header.writeUInt32LE(data.length, at + 8);
    header.writeUInt32LE(offset, at + 12);
    offset += data.length;
  });
  return Buffer.concat([header, ...images.map((image) => image.data)]);
}

async function main() {
  await Promise.all(["public/icons", "docs/brand"].map((dir) => mkdir(dir, { recursive: true })));

  await writeFile("src/app/icon.svg", faviconSvg());
  // An .ico cannot follow the browser's theme, so both strokes get one green that shows on light and dark tabs.
  const both = "#17a06f";
  const tab = markSvg({ ink: both, slash: both }).replace('viewBox="0 0 32 32"', 'viewBox="1 1 30 30"');
  const sizes = [16, 32, 48];
  await writeFile(
    "src/app/favicon.ico",
    ico(await Promise.all(sizes.map(async (size) => ({ size, data: await png(tab, size) })))),
  );
  await writeFile("src/app/apple-icon.png", await png(tileSvg(180), 180));
  await writeFile("public/icons/icon-192.png", await png(tileSvg(192), 192));
  await writeFile("public/icons/icon-512.png", await png(tileSvg(512), 512));
  // Android cuts these to a circle or a rounded square: everything that matters stays in the middle 80%.
  await writeFile("public/icons/icon-maskable-512.png", await png(tileSvg(512, 0.5), 512));
  // For emails, where SVG is not shown. Three times the size it is shown at.
  const wide = (height: number) => [Math.round((height * WORDMARK.width) / WORDMARK.height), height] as const;
  await writeFile("public/icons/wordmark.png", await png(wordmarkSvg(LOGO_ON.light), ...wide(84)));

  for (const [name, colors] of Object.entries(LOGO_ON)) {
    if (name === "forest") continue;
    await writeFile(`docs/brand/mark-${name}.svg`, `${markSvg(colors)}\n`);
    await writeFile(`docs/brand/mark-${name}.png`, await png(markSvg(colors), 1024));
    await writeFile(`docs/brand/wordmark-${name}.svg`, `${wordmarkSvg(colors)}\n`);
    await writeFile(`docs/brand/wordmark-${name}.png`, await png(wordmarkSvg(colors), ...wide(512)));
  }
  const { ink, paper } = BRAND_COLORS;
  await writeFile("docs/brand/mark-one-colour.svg", `${markSvg({ ink, slash: ink })}\n`);
  // Profile pictures are cut to a circle, so the mark is a little smaller than on an app icon.
  await writeFile("docs/brand/profile-forest.png", await png(tileSvg(1024, 0.54), 1024));
  await writeFile("docs/brand/profile-paper.png", await png(tileSvg(1024, 0.54, paper, LOGO_ON.light), 1024));
  console.log("Wrote the icons and docs/brand");
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
