// Three moments when the ordinary rules stand still: how she comes into the first dream, how she wakes from one, and the last page.
import { clamp, damp, hyp, rnd, wob } from './util.js';
import { CAM_Y } from './render.js';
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

// the last page: morning, a man at a window, and the keys move the butterfly. Nothing is explained here
const PERCH = [
  [-36, -34],
  [0, 236],
  [285, -26],
  [-270, 6],
];

export class LastPage {
  constructor(g) {
    this.g = g;
    Object.assign(this, {
      x: PERCH[0][0],
      y: PERCH[0][1],
      vx: 0,
      vy: 0,
      t: 0,
      sit: 2,
      ph: 0,
      idle: 0,
      bird: 2,
      out: null,
      done: 0,
    });
  }

  step(dt) {
    const g = this.g,
      I = g.input;
    this.t += dt;
    this.ph += dt * (this.sit > 0.1 ? 1.6 : 13);
    const [ax, ay] = this.out || [I.x, I.y || (I.jump ? 1 : 0)];
    if ((this.bird -= dt) < 0) {
      this.bird = rnd(3, 7);
      g.sfx('bird');
    }
    if (ax || ay) {
      this.idle = 0;
      if (this.sit > 0) {
        this.sit = 0;
        this.vy = 130;
        g.sfx('flap');
      }
    } else this.idle += dt;
    if (this.idle > 16 && !this.out) this.out = [0.8, 0.7]; // nobody at the keys: it finds the window by itself
    const land = PERCH.find(([x, y]) => hyp(this.x - x, this.y - y) < 30);
    if (land && !ax && !ay && this.t > 1) {
      this.sit += dt;
      this.x = damp(this.x, land[0], 4, dt);
      this.y = damp(this.y, land[1], 4, dt);
      this.vx = this.vy = 0;
    } else if (this.sit <= 0) {
      this.vx = damp(this.vx, ax * 240 + wob(this.t * 2.1, 1) * 46, 3, dt);
      this.vy = damp(this.vy, ay * 205 + wob(this.t * 2.7, 5) * 60, 3, dt);
      this.x += this.vx * dt;
      this.y = Math.max(-150, this.y + this.vy * dt);
    }
    g.ui.tell(this.t > 5 && this.sit > 0 ? { k: [['W', 'A', 'S', 'D']] } : null);
    if (!this.done && (Math.abs(this.x) > g.r.halfW + 40 || this.y > CAM_Y + g.r.halfH + 40)) {
      this.done = 1;
      g.flow.closing();
    }
  }

  draw(b) {
    const a = clamp(this.vx * -0.0022, -0.6, 0.6),
      w = Math.sin(this.ph) * 1.25;
    b.quad(this.x + 2, this.y - 2, 88, 88, a, [0.16, 0.1, 0.07, 1], M.FLY, 0, w);
    b.quad(this.x, this.y, 78, 78, a, [1, 0.97, 0.9, 1], M.FLY, 0.05, w);
  }
}
