// Pack transparent detail shots and the common play-plane artwork.
// NODE_PATH=/path/to/node_modules node tools/contacts/pack.mjs path/to/input
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const sharp = createRequire(import.meta.url)('sharp');
const src = resolve(process.argv[2] || 'assets/raw/contacts');
const dir = fileURLToPath(new URL('../../assets/art/close/', import.meta.url));
await mkdir(dir, { recursive: true });
const plates = { farewell: [1536, 1024], omens: [1536, 1024], touch: [1536, 1024], wards: [1024, 1536] };
for (const [name, size] of Object.entries(plates)) {
  const image = sharp(resolve(src, name + '.png'));
  const m = await image.metadata();
  assert.ok(m.hasAlpha, name);
  assert.deepEqual([m.width, m.height], size, name);
  // The boundary cords are centred at 231 and 791. Omit blank padding to
  // keep a single small texture for both sides of every arena.
  let plate = image;
  if (name === 'wards') {
    const halves = await Promise.all(
      [231, 791].map(async (x, i) => ({
        input: await image
          .clone()
          .extract({ left: x - 64, top: 0, width: 128, height: 1536 })
          .png()
          .toBuffer(),
        left: 128 * i,
        top: 0,
      })),
    );
    plate = sharp({ create: { width: 256, height: 1536, channels: 4, background: '#00000000' } }).composite(halves);
  }
  const out = await plate
    .resize({ width: name === 'omens' ? 768 : name === 'wards' ? 256 : m.width, withoutEnlargement: true })
    .webp({ quality: 95, alphaQuality: 100, smartSubsample: true, effort: 5 })
    .toFile(resolve(dir, name + '.webp'));
  console.log(name, out.width, out.height, out.size);
}
