// The ground, and who stands on it. Without a boss she walks out at the far end.
import { Level, G, S } from '../../level.js';

export default function level() {
  const END = 2400;
  return new Level({
    start: [-250, 0],
    x0: -520,
    x1: END,
    end: END,
    mid: END / 2,
    plats: [G(-1100, END + 900)],
    groups: [{ at: 700, foes: [S('spear', 1300, { f: 1 }), S('fan', 1450, { f: 1 })] }],
    writing: [{ at: 120, x: 520 }],
  });
}
