// Keep the sheet slots and every world-space dimension fixed. Only the packed
// rectangles, local pixel anchors and units per texel change in a detail build.
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

export const detailedSheet = (key) => key === 'cast_people' || key === 'cast_valley';
export function detailedCast(cast, layout) {
  assert.deepEqual(Object.keys(layout).sort(), ['people', 'valley']);
  const result = { ...cast };
  for (const [key, { size, frames }] of Object.entries(layout)) {
    const src = cast[key];
    assert(detailedSheet('cast_' + key) && src, key);
    assert.deepEqual(
      Object.keys(frames).sort(),
      Object.keys(src.frames).sort(),
      'Repack the updated ' + key + ' sheet',
    );
    const next = {};
    for (const [name, q] of Object.entries(src.frames)) {
      const { r } = frames[name];
      const scale = r[2] / q.r[2];
      assert((scale === 1 || scale === 2) && r[3] === q.r[3] * scale, name);
      const item = (next[name] = { ...q, r });
      if (scale === 1) continue;
      item.s = q.s / scale;
      item.density = scale;
      for (const k of ['o', 'h', 't']) if (q[k]) item[k] = q[k].map((v) => v * scale);
    }
    result[key] = { size, frames: next };
  }
  return result;
}

export function detailOptions(enabled) {
  return {
    define: { DETAIL_BUILD: String(enabled) },
    plugins: enabled
      ? [
          {
            name: 'detail-art',
            setup(build) {
              build.onLoad({ filter: /src[\\/]cast\.json$/ }, async ({ path }) => {
                const layout = JSON.parse(
                  await readFile(new URL('../assets/detail/layout.json', import.meta.url), 'utf8'),
                );
                const base = JSON.parse(await readFile(path, 'utf8'));
                return { contents: JSON.stringify(detailedCast(base, layout)), loader: 'json' };
              });
            },
          },
        ]
      : [],
  };
}
