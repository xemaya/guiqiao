// A small court under the great tree: in on the left, out through the round gate. scene.js paints it, for the three who sit here.
import { Level, G } from '../../level.js';

export const PLACES = { yin: 0, qin: 385, li: -570, zhu: 768 };
export default function level() {
  return new Level({
    mid: 160, // where the camera rests
    water: -1e4, // none: flagstones
    start: [-460, 0],
    x0: -640,
    x1: 1000,
    end: 900,
    plats: [G(-1500, 2200, 0, { hide: true })],
    lookAt: () => 0,
  });
}
