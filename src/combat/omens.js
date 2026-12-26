// Ink on the play plane. These tiny sprites are kept out of the body atlas
// slots and the mirror pass: a tell has one point of origin even over water.
export const OMENS = 'close/omens';
const crop = (x, y, w, h) => [x / 1536, 1 - (y + h) / 1024, (x + w) / 1536, 1 - y / 1024];
const parts = {
  pearl: crop(34, 98, 820, 376),
  red: crop(902, 52, 612, 466),
  full: crop(217, 563, 411, 418),
  empty: crop(904, 563, 413, 418),
};

export function omen(b, kind, x, y, w, h, alpha = 1, glow = 0, flip = false) {
  if (!Number.isFinite(x + y + w + h + alpha + glow) || alpha <= 0) return;
  b.omens.push({ x: x - w / 2, y: y - h / 2, w, h, uv: parts[kind], alpha, glow, flip });
}
export function paintOmens(r, b) {
  for (const o of b.omens) r.sprite(OMENS, o.x, o.y, o.w, o.h, 1, o);
}
