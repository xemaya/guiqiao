// Pack the hand-painted contact plates at their original pixel density.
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
const plates = { farewell: [1536, 1024], omens: [1536, 1024], touch: [1536, 1024] };
for (const [name, size] of Object.entries(plates)) {
  const image = sharp(resolve(src, name + '.png'));
  const m = await image.metadata();
  assert.ok(m.hasAlpha, name);
  assert.deepEqual([m.width, m.height], size, name);
  const out = await image
    .resize({ width: name === 'omens' ? 768 : m.width, withoutEnlargement: true })
    .webp({ quality: 95, alphaQuality: 100, smartSubsample: true, effort: 5 })
    .toFile(resolve(dir, name + '.webp'));
  console.log(name, out.width, out.height, out.size);
}
