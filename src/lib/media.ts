/** What an uploaded picture is for. Decides its size, and which workspace it belongs to. */
export const MEDIA_PURPOSES = ["preview", "avatar", "background", "thumbnail", "logo"] as const;
export type MediaPurpose = (typeof MEDIA_PURPOSES)[number];

export function isMediaPurpose(value: unknown): value is MediaPurpose {
  return typeof value === "string" && (MEDIA_PURPOSES as readonly string[]).includes(value);
}

/** Types people can pick in a file dialog. SVG can carry scripts and HEIC cannot be decoded, so neither is here. */
export const MEDIA_ACCEPT = "image/png,image/jpeg,image/webp,image/gif,image/avif";

/** Where an uploaded picture is served. Same origin, so pages can show it under their own CSP. */
export function mediaUrl(id: string): string {
  return `/api/media/${id}`;
}

/** The other way round: the id in such an address, or `null` for a picture that lives somewhere else. */
export function mediaIdOf(url: string): string | null {
  return /^\/api\/media\/([0-9a-f-]{36})$/.exec(url)?.[1] ?? null;
}
