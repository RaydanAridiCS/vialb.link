/**
 * Renders into out/: `pnpm run reel`, `pnpm run stills`. Add a word to render only what contains it:
 * `pnpm run stills Looks`, `pnpm run reel dark`.
 *
 * Remotion downloads its own browser the first time. To use one you already have, set STUDIO_BROWSER to the path of
 * a Chrome or chrome-headless-shell program.
 */
import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { bundle } from "@remotion/bundler";
import { getCompositions, renderMedia, renderStill } from "@remotion/renderer";
import { withSite } from "../webpack.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(root, "out");
const [what, only = ""] = process.argv.slice(2);
if (what !== "reel" && what !== "stills") {
  console.error("Use: render.mjs reel|stills [part of a name]");
  process.exit(1);
}
mkdirSync(out, { recursive: true });

const browserExecutable = process.env.STUDIO_BROWSER || null;
const serveUrl = await bundle({
  entryPoint: path.join(root, "src/index.ts"),
  webpackOverride: withSite(root),
  // The cache does not notice a change in tsconfig.json or in the site's stylesheet.
  enableCaching: false,
  // Where Tailwind starts looking for class names.
  rootDir: root,
});
const compositions = await getCompositions(serveUrl, { browserExecutable });

for (const composition of compositions) {
  const isStill = composition.durationInFrames === 1;
  if (isStill !== (what === "stills")) continue;
  for (const theme of ["light", "dark"]) {
    const name = `${composition.id}-${theme}`.toLowerCase();
    if (!name.includes(only.toLowerCase())) continue;
    const inputProps = { ...composition.defaultProps, theme };
    const options = {
      serveUrl,
      composition: { ...composition, props: inputProps },
      inputProps,
      browserExecutable,
    };
    if (isStill) {
      await renderStill({ ...options, output: path.join(out, `${name}.png`) });
    } else {
      await renderMedia({
        ...options,
        codec: "h264",
        crf: 16,
        // Two pictures at a time: enough, without filling the memory of a laptop.
        concurrency: 2,
        imageFormat: "jpeg",
        jpegQuality: 95,
        outputLocation: path.join(out, `${name}.mp4`),
      });
    }
    console.log(`out/${name}.${isStill ? "png" : "mp4"}`);
  }
}
