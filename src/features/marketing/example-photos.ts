import path from "node:path";
import sharp from "sharp";
import { PICTURES } from "@/features/showcase/pictures";
import { logger } from "@/lib/logger";
import type { PhotoOf } from "./page-image";

/** The example photos as they go into a share image: small JPEGs, which every SVG renderer can read. */
async function load(): Promise<PhotoOf> {
  const photos = new Map<string, string>();
  await Promise.all(
    Object.values(PICTURES).map(async (address) => {
      try {
        const file = path.join(/* turbopackIgnore: true */ process.cwd(), "public", address);
        const jpeg = await sharp(file).resize(320, 320, { fit: "cover" }).jpeg({ quality: 80 }).toBuffer();
        photos.set(address, `data:image/jpeg;base64,${jpeg.toString("base64")}`);
      } catch (error) {
        // The page is then drawn with the first letter of its name, as a real one without a picture is.
        logger.warn({ err: error, address }, "example photo could not be read");
      }
    }),
  );
  return (address) => photos.get(address) ?? null;
}

let loaded: Promise<PhotoOf> | null = null;

export function examplePhotos(): Promise<PhotoOf> {
  loaded ??= load();
  return loaded;
}
