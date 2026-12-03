import type { MediaPurpose } from "@/lib/media";

export interface ProcessedImage {
  data: Uint8Array;
  contentType: "image/webp";
  width: number;
  height: number;
}

export interface ImageProcessor {
  /**
   * Turns an untrusted upload into a small, clean picture: upright, without metadata, resized for its purpose.
   * Throws `ValidationError` with a message for the person uploading when the file is not a usable picture.
   */
  process(input: Uint8Array, purpose: MediaPurpose): Promise<ProcessedImage>;
}
