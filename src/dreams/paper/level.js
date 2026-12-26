// 齐物纸 · 濠梁旧桥. Nothing at all, and her steps in it; then half a stone, a bridge, and somebody who sits by the water.
import { Level, G } from '../../level.js';
import place, { BANK, FAR, LOCK, memories, SEAT, WATER } from './place.js';

export default function level() {
  return new Level({
    mid: SEAT,
    water: WATER,
    deep: -190,
    haoliang: place,
    props: memories,
    start: [700, 0],
    x0: BANK - 600,
    x1: FAR,
    end: FAR - 400,
    plats: [G(BANK - 1400, FAR + 1200, 0, { hide: true })],
    lookAt: () => 0,
    boss: { cue: 'hui', at: LOCK[0] + 130, lock: LOCK, x: SEAT },
  });
}
