// Development only. Lossless source plates and per-image prompts are in the opening handoff.
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
const sharp = createRequire(import.meta.url)('sharp');
const dest = fileURLToPath(new URL('../../assets/art/opening/', import.meta.url));
const source = resolve(process.argv[2] || 'assets/raw/opening');
await mkdir(dest, { recursive: true });
for (const [key, width, height, out = width] of [
  ['portrait', 1672, 941],
  ['lettering', 1774, 887, 1176],
  ['wing', 1254, 1254, 384],
  ['receive', 1672, 941],
  ['grip', 1536, 1024],
]) {
  const plate = sharp(resolve(source, key + '.png'));
  const m = await plate.metadata();
  assert.deepEqual([m.width, m.height], [width, height], key);
  if (key !== 'portrait') assert(m.hasAlpha, key);
  const file = await plate
    .resize({ width: out })
    .webp({ quality: 95, alphaQuality: 100, smartSubsample: true, effort: 5 })
    .toFile(resolve(dest, key + '.webp'));
  console.log(key, file.width, file.height, file.size);
}
