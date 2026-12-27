// Ink on the play plane. These tiny sprites are kept out of the body atlas
// slots and the mirror pass: a tell has one point of origin even over water.
import { STRIKES, strikeUV } from '../drawings/strikes.js';
export const OMENS = 'close/omens';
const crop = (x, y, w, h) => [x / 1536, 1 - (y + h) / 1024, (x + w) / 1536, 1 - y / 1024];
const parts = {
  pearl: strikeUV('white'),
  quick: strikeUV('lightning'),
  red: strikeUV('danger'),
  full: crop(217, 563, 411, 418),
  empty: crop(904, 563, 413, 418),
};

export function omen(b, kind, x, y, w, h, alpha = 1, glow = 0, flip = false) {
  if (!Number.isFinite(x + y + w + h + alpha + glow) || alpha <= 0) return;
  const sheet = kind === 'full' || kind === 'empty' ? OMENS : STRIKES;
  b.omens.push({ sheet, x: x - w / 2, y: y - h / 2, w, h, uv: parts[kind], alpha, glow, flip });
}
export function paintOmens(r, b) {
  for (const o of b.omens) r.sprite(o.sheet, o.x, o.y, o.w, o.h, 1, o);
}
