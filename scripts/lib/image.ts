// Same re-encode pipeline as src/lib/image.ts (auto-rotate, cap dimensions,
// strip EXIF via re-encoding to JPEG) — duplicated here rather than imported
// because that module starts with `import "server-only"`, which only
// resolves correctly inside Next's webpack build (it aliases the package to
// a no-op there); run directly under tsx/node it always throws.
import sharp from "sharp";

const MAX_DIMENSION = 1600;
const JPEG_QUALITY = 82;

export async function processUploadedImage(input: Buffer | ArrayBuffer): Promise<Buffer> {
  const buffer = Buffer.isBuffer(input) ? input : Buffer.from(input);
  return sharp(buffer)
    .rotate()
    .resize({ width: MAX_DIMENSION, height: MAX_DIMENSION, fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: JPEG_QUALITY, mozjpeg: true })
    .toBuffer();
}
