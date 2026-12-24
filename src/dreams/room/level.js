// Morning. A table by a window; nothing to fight.
import { Level } from '../../level.js';

export default function level() {
  return new Level({
    water: -99999,
    mid: 0,
    start: [0, 0],
    x0: -900,
    x1: 900,
    end: 0,
    plats: [{ x0: -2000, x1: 2000, y: 0, hide: true }],
  });
}
