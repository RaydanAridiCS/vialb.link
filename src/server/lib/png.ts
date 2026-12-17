/**
 * SVG to PNG, as small as flat drawings can be: chat apps skip pictures that are slow to load. sharp (native) is only
 * loaded once a picture is asked for.
 */
export async function flatPng(svg: string): Promise<Uint8Array> {
  const { default: sharp } = await import("sharp");
  return new Uint8Array(
    await sharp(Buffer.from(svg))
      .png({ palette: true, quality: 95, effort: 8, compressionLevel: 9 })
      .toBuffer(),
  );
}
