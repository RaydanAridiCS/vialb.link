import { photoAddress } from "@/features/showcase/photo-address";

/** The shape chat apps use for a shared link, 1200 by 630. */
const widePicture = (background: string, body: string) =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 126" width="1200" height="630"><rect width="240" height="126" fill="${background}"/>${body}</svg>`,
  )}`;

/** Stands in for the picture of a site that has not been asked yet: its name, on the green of the app. */
export function hostPicture(host: string): string {
  const name = host.length > 22 ? `${host.slice(0, 21)}…` : host;
  const size = Math.min(26, 300 / Math.max(8, name.length));
  const safe = name.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  return widePicture(
    "#15533F",
    `<path fill="#0E3B2E" d="M150 0h60l-50.4 126h-60z"/><text x="120" y="${63 + size * 0.35}" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="700" font-size="${size}" fill="#F2EDE6">${safe}</text>`,
  );
}

/** Photos for the example pages, in public/examples. All are CC0: docs/example-photos.md says where each is from. */
export const PICTURES = {
  /** Glazed vases, wide, as the picture of a shared link. */
  vases: photoAddress("vases"),
  hands: photoAddress("hands"),
  bowl: photoAddress("bowl"),
  wheel: photoAddress("wheel"),
  coffee: photoAddress("coffee"),
  runner: photoAddress("runner"),
  turntable: photoAddress("turntable"),
  peonies: photoAddress("peonies"),
  books: photoAddress("books"),
  pool: photoAddress("pool"),
  lake: photoAddress("lake"),
} as const;

export type PictureName = keyof typeof PICTURES;
