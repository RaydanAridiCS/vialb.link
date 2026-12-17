import type { MediaPurpose } from "@/lib/media";
import { ValidationError } from "@/server/errors";
import type { ImageProcessor, ProcessedImage } from "@/server/ports/image-processor";

/** Large enough for phone cameras, small enough that a "decompression bomb" is refused before it is decoded. */
const MAX_INPUT_PIXELS = 50_000_000;
/** The finished file. Quality is lowered step by step until it fits. */
const MAX_OUTPUT_BYTES = 600 * 1024;
const QUALITIES = [82, 70, 55, 40];

const BOXES: Record<MediaPurpose, { width: number; height: number; fit: "cover" | "inside" }> = {
  preview: { width: 1200, height: 1200, fit: "inside" },
  background: { width: 1600, height: 1600, fit: "inside" },
  // Also used as the large picture across the top of a bio page.
  avatar: { width: 800, height: 800, fit: "cover" },
  // Also used large, above the label of a link, so it keeps its shape.
  thumbnail: { width: 800, height: 800, fit: "inside" },
  // The middle of a QR code.
  logo: { width: 512, height: 512, fit: "inside" },
};

const ascii = (bytes: Uint8Array, start: number, end: number) =>
  String.fromCharCode(...bytes.subarray(start, end));

/** Decides by content, never by file name or the type the browser claims. `null` = not a picture we accept. */
export function sniffImage(bytes: Uint8Array): "png" | "jpeg" | "gif" | "webp" | "avif" | "heic" | null {
  if (bytes.length < 16) return null;
  if (bytes[0] === 0x89 && ascii(bytes, 1, 8) === "PNG\r\n\x1a\n") return "png";
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpeg";
  if (/^GIF8[79]a$/.test(ascii(bytes, 0, 6))) return "gif";
  if (ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 12) === "WEBP") return "webp";
  if (ascii(bytes, 4, 8) === "ftyp") {
    const brand = ascii(bytes, 8, 12);
    if (brand === "avif" || brand === "avis") return "avif";
    if (/^(heic|heix|hevc|hevx|heim|heis|mif1|msf1)$/.test(brand)) return "heic";
  }
  return null;
}

export class SharpImageProcessor implements ImageProcessor {
  /** One picture at a time: decoding a large photo needs a lot of memory, and this often runs on a small server. */
  private queue: Promise<unknown> = Promise.resolve();

  process(input: Uint8Array, purpose: MediaPurpose): Promise<ProcessedImage> {
    const result = this.queue.then(() => this.convert(input, purpose));
    this.queue = result.catch(() => undefined);
    return result;
  }

  private async convert(input: Uint8Array, purpose: MediaPurpose): Promise<ProcessedImage> {
    const kind = sniffImage(input);
    if (kind === "heic") {
      throw new ValidationError(
        "HEIC photos are not supported. Save the photo as JPEG or PNG and try again.",
        {
          field: "file",
        },
      );
    }
    if (!kind) {
      throw new ValidationError("Upload a PNG, JPEG, WebP, GIF or AVIF picture.", { field: "file" });
    }

    // sharp (native) is only loaded once someone uploads something.
    const { default: sharp } = await import("sharp");
    const box = BOXES[purpose];
    try {
      for (const quality of QUALITIES) {
        // Metadata (camera, GPS) is dropped because it is not asked for. Orientation is applied first.
        const { data, info } = await sharp(input, {
          limitInputPixels: MAX_INPUT_PIXELS,
          failOn: "error",
          animated: false,
        })
          .autoOrient()
          .resize({ ...box, withoutEnlargement: box.fit === "inside" })
          .webp({ quality })
          .toBuffer({ resolveWithObject: true });
        if (data.length <= MAX_OUTPUT_BYTES) {
          return {
            data: new Uint8Array(data),
            contentType: "image/webp",
            width: info.width,
            height: info.height,
          };
        }
      }
    } catch (error) {
      const tooLarge = error instanceof Error && /pixel limit/i.test(error.message);
      throw new ValidationError(
        tooLarge
          ? "This picture has too many pixels. Make it smaller and try again."
          : "This file could not be read as a picture. It may be damaged.",
        { field: "file" },
      );
    }
    throw new ValidationError("This picture is too detailed to store. Try a smaller one.", { field: "file" });
  }
}
