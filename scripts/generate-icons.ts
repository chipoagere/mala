// Generates the PWA app icons from a simple inline SVG mark — run once
// whenever the mark design changes: npx tsx scripts/generate-icons.ts
import sharp from "sharp";
import { mkdirSync, writeFileSync } from "fs";
import { join } from "path";

const svg = `
<svg width="512" height="512" viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">
  <rect width="512" height="512" rx="96" fill="#1a1a1a"/>
  <text x="256" y="340" font-family="Georgia, 'Times New Roman', serif" font-size="300" font-weight="700"
        fill="#ffffff" text-anchor="middle">m</text>
</svg>
`;

const sizes = [192, 512];
const outDir = join(__dirname, "..", "public", "icons");

async function main() {
  mkdirSync(outDir, { recursive: true });
  const buf = Buffer.from(svg);

  for (const size of sizes) {
    const png = await sharp(buf).resize(size, size).png().toBuffer();
    writeFileSync(join(outDir, `icon-${size}.png`), png);
    console.log(`wrote icons/icon-${size}.png`);
  }

  // Apple touch icon (no transparency, square, no rounded corners needed —
  // iOS applies its own mask).
  const apple = await sharp(buf).resize(180, 180).png().toBuffer();
  writeFileSync(join(__dirname, "..", "public", "apple-touch-icon.png"), apple);
  console.log("wrote apple-touch-icon.png");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
