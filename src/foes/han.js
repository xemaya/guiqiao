// 旱鱼灵: one of those who lived in the river, and has been dry for a hundred years. Bones again, with the head of a fish.
// The same as with every heap of bones: the blade first, then a seam while it lies about, and home. It leaves a little water where it fell.
import { cutout } from '../drawings/cutout.js';
import { Skull } from './skull.js';
const BLUE = [0.4, 0.85, 1, 1];

export class Han extends Skull {
  static is = { name: '旱鱼灵', moves: { rake: ['两爪', '白'], toss: ['扔头', '弹'] } };

  constructor(g, o) {
    super(g, {
      cast: 'barge',
      as: 'han',
      paintedHead: true,
      tint: null,
      poses: { sleep: 'walk0', walk1: 'walk0', hurt: 'wind', slam: 'toss', leap: 'wind' },
      ...o,
    });
  }

  kill(lines, dir, pw, clean) {
    const g = this.g;
    super.kill(lines, dir, pw, clean);
    g.sfx('splash');
    g.fx.petals(this.x, this.y + 20, 10, [BLUE, [0.9, 1, 1, 1]], 300, 0.5);
    if (g.level.wet && this.ground && g.level.wet.length < 40) g.level.wet.push({ x: this.x, y: this.y, w: 78, t: 0 });
  }

  skull(b, x, y, s, r, back, f = 1) {
    cutout(b, 'barge', 'han.head', x, y, 66 * s * f, 38 * s, {
      angle: r,
      tint: back ? [0.54, 1.21, 1.65, 1] : undefined,
    });
    b.glow(x, y, 25 * s, BLUE, back ? 0.95 : 0.24);
  }
}
