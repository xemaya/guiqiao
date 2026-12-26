// On-demand scenery. Share the two S01 textures by path, so a combined build loads them once.
export const courtTextures = ['far_court', 'court_floor', 'haoliang/chun', 'haoliang/courtyard', 'desk'];
export const hollowTextures = ['tree_hollow'];

export function paintChun(r, x = 590, y = 0) {
  // x is the centre of the canopy. The trunk is left of centre, over the seated scholar.
  r.sprite('haoliang/chun', x - 625, y - 28, 1250, 833.33, 1, { sway: 0.08 });
}

export function paintHollow(r, x = 8060, y = 0) {
  // The little floor at the mouth sits at pixel (690,950) in the 1536x1024 painting.
  const k = 0.556;
  r.sprite('tree_hollow', x - 690 * k, y - 74 * k, 1536 * k, 1024 * k, 1, { sway: 0.05 });
}

// The same painted moon gate on the approach and inside the garden. Draw
// the opening once. The eaves at columns 2020 and 217 have matching tiles.
// Only the plain band repeats, so the wall can reach the edge of wide shots.
export function paintMoonWall(r, x, y, w, h, p, style, keepLeft = false) {
  const scale = w / 2172;
  const [, bottom, , top] = style.uv || [0, 0, 1, 1];
  const span = (left, u, v, flip = false) =>
    r.sprite('haoliang/courtyard', left, y, (v - u) * scale, h, p, {
      ...style, uv: [u / 2172, bottom, v / 2172, top], flip,
    });
  // Leave the outer corner visible as she approaches the wall from the left.
  const start = keepLeft ? 0 : 112;
  span(x + start * scale, start, 2020);
  const [cx, , zoom] = r.camP(p);
  const radius = (r.halfW + 64) / zoom;
  const step = (1060 - 217) * scale;
  for (let at = x + 2020 * scale, flip = false; at < cx + radius; at += step, flip = !flip)
    span(at, 217, 1060, flip);
  if (!keepLeft) {
    const back = (1072 - start) * scale;
    for (let at = x + start * scale, flip = true; at > cx - radius; at -= back, flip = !flip)
      span(at - back, start, 1072, flip);
  }
}

// For use in the renderer's scene pass. The level supplies the actors and the six moving gold threads.
// sky: paints between the far hills and the wall
export function paintCourt(r, { desk = true, flipDesk = false, sky } = {}) {
  // Keep the sun on its mark. On ultrawide screens the shorter strip of sky
  // to its right must still cover the top corner beyond the moving eaves.
  const sun = 390, u = 0.794;
  const width = Math.max(2510, 3.2 * r.halfW + 240, 6.3 * r.halfH, (r.halfW + 80 - sun) / (1 - u));
  const height = width / 3;
  r.sprite('far_court', sun - width * u, 254 - height * 0.434, width, height, 0.07, {
    tint: [1, 0.969, 0.923, 1],
  });
  if (sky) sky();
  const w = Math.max(2600, 2 * r.halfW + 1500),
    floorH = Math.max(390, r.halfH);
  r.sprite('court_floor', 350 - w / 2, 60 - floorH, w, floorH, 1);
  const plate = 'haoliang/courtyard',
    tint = [0.977, 0.83, 0.685, 1];
  paintMoonWall(r, -424, -48, 2172 * 0.75, 543, 0.97, { tint });
  // Shallow reflection in the damp flagstones. Never stamp the actors into this layer.
  r.sprite(plate, -340, -211, 1440, 267, 0.97, {
    uv: [112 / 2172, 0.89, 2032 / 2172, 0.19],
    tint: [0.72, 0.72, 0.73, 1],
    alpha: 0.14,
    blur: 1.9,
    edge: 0.23,
  });
  r.sprite('haoliang/chun', -435, -453, 1250, 475, 1, {
    uv: [0, 1, 1, 0],
    tint: [0.31, 0.35, 0.42, 1],
    alpha: 0.17,
    blur: 2.6,
    edge: 0.15,
  });
  paintChun(r, 190, 17);
  if (desk) r.sprite('desk', flipDesk ? -243 : 8, -2, 235, 101, 1, { flip: flipDesk, tint: [0.99, 0.89, 0.79, 1] });
}
