// Offline proof sheets only. The two textures use the same UVs and the exact same meshes.
// Run with the original drawing sources and sharp. No native dependencies for preview or game.
import { createRequire } from 'node:module';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
const sharp = createRequire(import.meta.url)('sharp');
const root = fileURLToPath(new URL('../../', import.meta.url));
const dir = resolve(process.argv[2] || 'assets/raw/drawings');
const to = resolve(root, 'tools/clarity/plates');
await mkdir(to, { recursive: true });
const cast = JSON.parse(await readFile(resolve(root, 'src/cast.json'), 'utf8'));
const size = [1376, 724];
const outfits = [
  ['ding', 'ge.stand', 'ge', [280, 28, 676, 1412], 14, 14],
  ['people', 'yin.sit0', 'yin', [0, 38, 885, 830], 268, 14],
  ['people', 'qin.play', 'qin', [885, 45, 865, 824], 686, 14],
  ['people', 'zhu.stand', 'zhu', [0, 5, 458, 817], 1144, 14],
  ['valley', 'jian.thrust', 'jian-ci', [18, 12, 1208, 594], 268, 372],
];
const meta = {};
const plates = [[], []];
for (const [sheet, name, source, [left, top, width, height], x, y] of outfits) {
  const isGe = source === 'ge';
  const path = isGe
    ? resolve(root, 'docs/第一关补画/ge-stand-v4.png')
    : source === 'yin'
      ? resolve(root, 'docs/第一关补画/yin-v2.png')
      : resolve(dir, source + '.png');
  const q = isGe
    ? { r: [0, 0, 236, 494], s: 0.5, g: [10, 19], w: '0'.repeat(220), c: '1'.repeat(190) }
    : cast[sheet].frames[name];
  const [, , w, h] = q.r;
  assert(x + w + 12 < size[0] && y + h + 12 < size[1]);
  if (isGe) {
    const local = (u, v) => [((u - left) * w) / width, ((v - top) * h) / height];
    Object.assign(q, { o: local(522, 1429), h: local(587, 245), t: local(940, 87) });
  }
  const set = (meta[sheet] ??= { size, frames: {} });
  set.frames[name] = { ...q, r: [x, y, w, h] };
  for (const s of [1, 2]) {
    const input = await sharp(path)
      .extract({ left, top, width, height })
      .ensureAlpha()
      .resize(w * s, h * s, { fit: 'fill' })
      .png()
      .toBuffer();
    plates[s - 1].push({ input, left: x * s, top: y * s });
  }
}
for (const s of [1, 2]) {
  const [width, height] = size.map((x) => x * s);
  await sharp({ create: { width, height, channels: 4, background: '#00000000' } })
    .composite(plates[s - 1])
    .webp({ quality: 94, alphaQuality: 100, smartSubsample: true, effort: 6 })
    .toFile(resolve(to, 'sample' + s + '.webp'));
}
await writeFile(resolve(to, 'sample.json'), JSON.stringify(meta));
