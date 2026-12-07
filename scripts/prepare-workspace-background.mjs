import sharp from "sharp";
import { fileURLToPath } from "node:url";

const source = fileURLToPath(new URL("../public/images/Application-background.jpg", import.meta.url));
const target = fileURLToPath(new URL("../public/images/workspace-background.webp", import.meta.url));

// Preserve the warehouse details; CSS controls dimming behind the interface.
const result = await sharp(source)
  .rotate()
  .resize({ width: 1440, withoutEnlargement: true })
  .webp({ quality: 80, effort: 6 })
  .toFile(target);

console.log(`Workspace background: ${result.width}×${result.height}, ${result.size} bytes`);
