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

// For use in the renderer's scene pass. The level supplies the actors and the six moving gold threads.
// sky: paints between the far hills and the wall
export function paintCourt(r, { desk = true, flipDesk = false, sky } = {}) {
  const width = Math.max(2510, 3.2 * r.halfW + 240, 6.3 * r.halfH);
  const height = width / 3;
  // The setting sun is seen through the door near the centre of the walk.
  r.sprite('far_court', -width * 0.794 + 390, 254 - height * 0.434, width, height, 0.07, {
    tint: [1, 0.969, 0.923, 1],
  });
  if (sky) sky();
  const w = Math.max(2600, 2 * r.halfW + 1500),
    floorH = Math.max(390, r.halfH);
  r.sprite('court_floor', 350 - w / 2, 60 - floorH, w, floorH, 1);
  const plate = 'haoliang/courtyard',
    tint = [0.977, 0.83, 0.685, 1];
  const wall = (x, u, v, flip = false) =>
    r.sprite(plate, x, -48, (v - u) * 0.75, 543, 0.97, { tint, uv: [u / 2172, 0, v / 2172, 1], flip });
  // Retain the round opening. Only continue the plain wall beyond the ends of the garden.
  wall(-340, 112, 2032);
  wall(-1060, 112, 1072, true);
  wall(1100, 112, 1072, true);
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
