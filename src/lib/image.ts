import "server-only";
import sharp from "sharp";

const MAX_DIMENSION = 1600; // px, longest side
const JPEG_QUALITY = 82;
export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024; // reject absurdly large uploads before processing

// Re-encodes an uploaded photo: auto-rotates using the EXIF orientation tag
// (so the image looks right without the tag), resizes it down to a sane max
// dimension, and re-encodes as JPEG — which, critically, drops ALL other
// metadata (GPS coordinates, camera make/model, timestamps) by default,
// since sharp only keeps it when you explicitly call withMetadata(). This is
// the actual mechanism behind "posting never shares your location": even if
// a photo's EXIF carries exact GPS coordinates, they never leave this step.
export async function processUploadedImage(input: Buffer | ArrayBuffer): Promise<Buffer> {
  const buffer = Buffer.isBuffer(input) ? input : Buffer.from(input);
  return sharp(buffer)
    .rotate()
    .resize({ width: MAX_DIMENSION, height: MAX_DIMENSION, fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: JPEG_QUALITY, mozjpeg: true })
    .toBuffer();
}
