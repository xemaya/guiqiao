// Two moments when the ordinary rules stand still: how she comes into the first dream, and how she wakes from one.
import { clamp } from './util.js';
import { M } from './batch.js';

// a white page, a drop of ink, and she stands up out of it. The colours come as she walks
export class Dawn {
  constructor(g) {
    this.g = g;
    this.t = 0;
    this.st = 0;
    this.x = g.player.x;
  }

  step(dt) {
    const g = this.g,
      p = g.player;
    this.t += dt;
    if (this.st === 0 && this.t > 1.7) {
      this.st = 1;
      this.y = 640;
      this.v = 0;
    }
    if (this.st === 1) {
      this.v += 2400 * dt;
      this.y -= this.v * dt;
      if (this.y < p.y + 26) this.splash();
    }
    if (this.st === 2 && this.t > 1.75) {
      this.st = 3;
      this.t = 0;
      p.ctl = true;
    }
    if (this.st !== 3) return;
    g.hintNow = p.x < this.x + 60 && this.t > 0.5 ? { k: [['D']] } : null;
    g.v.paper = Math.min(g.v.paper, 1 - clamp((p.x - this.x - 20) / 820));
    if (g.v.paper < 0.004) {
      g.v.paper = 0;
      g.pro = null;
      g.hintNow = null;
      g.ui.show(true);
      g.flow.announce();
      g.snd.music(g.dream.music);
      if (g.lesson) g.lesson.next();
    }
  }

  splash() {
    const g = this.g,
      p = g.player,
      ink = [0.02, 0.02, 0.03, 0.8];
    this.st = 2;
    this.t = 0;
    p.hide = false;
    g.sfx('splash');
    g.shake(9);
    g.fx.ink(p.x, 40, 40, 620);
    g.fx.ink(p.x, 14, 26, 300);
    g.fx.dust(p.x, 4, 14, -1, ink);
    g.fx.dust(p.x, 4, 14, 1, ink);
    p.rig.fresh = true;
    p.rig.play('down', [
      [0.12, 'down', { sy: 0.2, sx: 1.7 }, { sy: 0.8, sx: 1.15 }],
      [0.95, 'down', { sy: 0.8, sx: 1.15 }, {}],
      [0.4, 'land', { sy: 0.96 }, {}],
      [0.2, 'idle', {}, {}],
    ]);
  }

  draw(b) {
    if (this.st !== 1) return;
    const x = this.g.player.x,
      y = this.y,
      c = [0.01, 0.01, 0.014, 1];
    b.quad(x, y, 15, 27, 0, c, M.INK, 0, 3);
    b.tube(
      [
        [x, y - 8],
        [x, y + 26],
        [x, y + 74],
        [x + 1, y + 170],
      ],
      [13, 11, 3.4, 0.4],
      c,
      M.GLOW,
      0,
      0,
    );
  }
}

// between two dreams there is a room, for a breath: he stirs, and goes under again
export class Nap {
  constructor(g, long) {
    this.g = g;
    this.t = 0;
    this.st = 0;
    this.d = long;
  }

  step(real) {
    const g = this.g;
    this.t += real;
    if (this.st === 0 && this.t > 0.95) {
      this.st = 1;
      g.ui.fade(1, 480);
    }
    if (this.st === 1 && this.t > 1.45) {
      this.st = 2;
      g.ui.nap(g.naps++);
      g.sfx('breath');
    }
    if (this.st === 2 && this.t > 1.45 + this.d) {
      g.ui.nap(null);
      g.dying = null;
      g.flow.wake();
      g.snd.duck(false);
      if (g.naps < 4 || this.d > 1.5)
        g.ui.pop(0.5, 0.42, '刀还在手里', { size: 8, color: '#f6f1e4', life: 1900, ls: '.3em', glow: '0 0 20px #000' });
      g.ui.fade(0, 800);
    }
  }

  hurry() {
    if (this.t > 1.2) this.t = 99;
  }
}
