// Pack the original transparent paintings. As for pack.mjs, sharp is
// an art tool only; neither the game nor its release build needs it.
// NODE_PATH=… node tools/contacts/strikes.mjs <seven plates>
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const sharp = createRequire(import.meta.url)('sharp');
const root = fileURLToPath(new URL('../../', import.meta.url));
const source = resolve(process.argv[2] || 'assets/raw/strikes');
const atlas = { width: 2048, height: 2048 };
const cells = {
  锋: {
    silver: [24, 56, 1488, 190, 12, 12, 992, 138],
    scarlet: [24, 299, 1488, 194, 1036, 12, 992, 138],
    ore: [24, 529, 1488, 212, 12, 174, 992, 138],
    foam: [24, 764, 1488, 216, 1036, 174, 992, 138],
  },
  兆: {
    brow: [23, 84, 462, 332, 12, 354, 288, 196],
    loop: [539, 25, 442, 442, 328, 350, 228, 228],
    flare: [1018, 66, 512, 369, 590, 346, 290, 198],
    knot: [35, 500, 470, 512, 913, 336, 296, 322],
    chime: [632, 481, 273, 536, 1235, 334, 158, 322],
    sand: [1065, 529, 411, 411, 1420, 352, 228, 228],
  },
  羽: {
    arrow: [6, 86, 756, 174, 12, 689, 478, 110],
    pinion: [777, 88, 756, 196, 522, 689, 478, 121],
    needle: [1, 375, 760, 226, 1032, 689, 478, 135],
    plume: [777, 378, 756, 223, 1542, 689, 478, 135],
    fire: [2, 679, 759, 260, 12, 853, 495, 172],
    surge: [773, 661, 763, 289, 535, 853, 495, 185],
  },
  丝: {
    hook: [13, 79, 372, 300, 11, 1554, 244, 199],
    ghost: [402, 3, 370, 402, 280, 1547, 205, 221],
    drop: [1206, 1, 287, 411, 510, 1547, 153, 221],
    river: [4, 490, 1531, 181, 695, 1543, 1328, 101],
    brocade: [4, 770, 1531, 187, 695, 1667, 1328, 108],
  },
  痕: {
    crack: [13, 160, 742, 168, 1067, 852, 456, 100],
    clang: [774, 125, 744, 217, 1682, 337, 332, 111],
    fang: [14, 474, 739, 136, 1067, 976, 456, 82],
    dart: [781, 397, 743, 245, 1682, 481, 332, 133],
    silk: [14, 688, 738, 235, 1553, 862, 452, 151],
    writ: [765, 684, 737, 238, 986, 1403, 359, 117],
  },
  锋鸣: {
    white: [135, 263, 1880, 220, 16, 1811, 659, 166],
    lightning: [160, 2, 1816, 252, 695, 1811, 655, 166],
    danger: [235, 481, 1760, 241, 1370, 1811, 660, 204],
  },
  迸: {
    flareUp: [127, 0, 287, 539, 12, 1100, 216, 400],
    wind: [579, 0, 381, 539, 258, 1100, 282, 400],
    jet: [1060, 0, 416, 540, 568, 1100, 302, 400],
    dust: [9, 610, 501, 354, 900, 1120, 352, 247],
    spray: [513, 586, 494, 378, 1280, 1120, 347, 266],
    sparks: [1019, 615, 516, 354, 1651, 1120, 378, 252],
  },
};
const entries = {},
  layers = [];
for (const [plate, items] of Object.entries(cells)) {
  const img = sharp(resolve(source, plate + '.png'));
  const meta = await img.metadata();
  const [w0, h0] = plate === '锋鸣' ? [2172, 724] : [1536, 1024];
  assert(meta.hasAlpha && meta.width === w0 && meta.height === h0, plate);
  for (const [name, [x, y, w, h, left, top, width, height]] of Object.entries(items)) {
    assert(left + width <= atlas.width && top + height <= atlas.height, name);
    for (const [key, [a, b, c, d]] of Object.entries(entries))
      assert(
        a + c + 12 <= left || left + width + 12 <= a || b + d + 12 <= top || top + height + 12 <= b,
        name + ' ' + key,
      );
    const input = await img
      .clone()
      .extract({ left: x, top: y, width: w, height: h })
      .resize({ width, height, fit: 'fill' })
      .png()
      .toBuffer();
    layers.push({ input, left, top });
    entries[name] = [left, top, width, height];
  }
}
const result = await sharp({ create: { ...atlas, channels: 4, background: '#00000000' } })
  .composite(layers)
  .webp({ quality: 90, alphaQuality: 97, smartSubsample: true, effort: 6 })
  .toFile(resolve(root, 'assets/art/close/strikes.webp'));
await writeFile(resolve(root, 'src/drawings/strikes.json'), JSON.stringify({ ...atlas, cells: entries }) + '\n');
console.log(Object.keys(entries).length, result.width, result.height, result.size);
