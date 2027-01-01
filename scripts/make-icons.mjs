// Converts the SVG sources in docs/assets to PNG.
// Usage: node scripts/make-icons.mjs [path-to-sharp]
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const sharp = require(process.argv[2] || "sharp");
const assets = join(dirname(fileURLToPath(import.meta.url)), "..", "docs", "assets");
const jobs = [
  ["icon.svg", "icon-128.png", 128, 128],
  ["icon.svg", "icon-32.png", 32, 32],
  ["banner.svg", "banner-220x140.png", 220, 140],
  ["banner.svg", "promo-440x280.png", 440, 280],
];
for (const [src, dst, width, height] of jobs) {
  await sharp(join(assets, src), { density: 288 }).resize(width, height).png().toFile(join(assets, dst));
  console.log(dst, width + "x" + height);
}
