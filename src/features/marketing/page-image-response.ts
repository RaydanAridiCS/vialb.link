import { env } from "@/lib/env";
import type { PublicPage } from "@/lib/public-pages";
import { flatPng } from "@/server/lib/png";
import { examplePhotos } from "./example-photos";
import { pageImageSvg } from "./page-image";

const drawn = new Map<string, Promise<Uint8Array>>();

/** The share image of a public page. Each is drawn once per start; there are only as many as there are pages. */
export async function pageImageResponse(page: PublicPage): Promise<Response> {
  let image = drawn.get(page.path);
  if (!image) {
    const host = new URL(env.SITE_URL).host;
    image = examplePhotos().then((photoOf) => flatPng(pageImageSvg(page, host, photoOf)));
    drawn.set(page.path, image);
    image.catch(() => drawn.delete(page.path));
  }
  return new Response((await image) as BodyInit, {
    headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=86400" },
  });
}
